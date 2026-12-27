# Shared by install.ps1, update.ps1 and uninstall.ps1. Windows PowerShell 5.1 and PowerShell 7.
# ASCII only: Windows PowerShell reads a file without a byte order mark as ANSI.

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Set-StrictMode -Version 2

$ServiceName = 'TuttiMail'
$ServiceAccount = "NT SERVICE\$ServiceName"
$EventSource = 'TuttiMail.Server'
$InstallDir = Join-Path $env:ProgramFiles 'tutti-mail'
$AppDir = Join-Path $InstallDir 'app'
$ServerExe = Join-Path $AppDir 'TuttiMail.Server.exe'
$StateFile = Join-Path $InstallDir 'install.json'
$DataDir = Join-Path $env:ProgramData 'tutti-mail'
$BackupDir = Join-Path $env:ProgramData 'tutti-mail-backups'
$FirewallRules = @('TuttiMail-HTTPS', 'TuttiMail-SMTP', 'TuttiMail-SMTP25')
$InstalledScripts = @('install.ps1', 'update.ps1', 'uninstall.ps1', 'common.ps1', 'trust-windows.ps1', 'trust-macos.sh')

function Test-Administrator {
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    (New-Object Security.Principal.WindowsPrincipal $identity).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

# Runs the calling script again with administrator rights, asking once, and returns its exit code.
function Invoke-Elevated([string]$Script, [System.Collections.IDictionary]$Parameters, [string]$Why) {
    Write-Host ''
    Write-Host 'Administrator rights are needed once, to:'
    Write-Host "  $Why"
    Write-Host 'Windows will now ask for permission. The work continues in a new window.'
    $arguments = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$Script`"", '-Elevated')
    foreach ($name in $Parameters.Keys) {
        $value = $Parameters[$name]
        if ($value -is [System.Management.Automation.SwitchParameter]) {
            if ($value.IsPresent) { $arguments += "-$name" }
        }
        else { $arguments += "-$name"; $arguments += "`"$value`"" }
    }
    $shell = (Get-Process -Id $PID).Path
    try { $process = Start-Process -FilePath $shell -ArgumentList $arguments -Verb RunAs -Wait -PassThru }
    catch { Write-Host 'Permission was not given. Nothing was changed.'; return 1 }
    return $process.ExitCode
}

# Keeps the elevated window open long enough to read it.
function Exit-Script([int]$Code, [switch]$Elevated) {
    if ($Elevated) { [void](Read-Host 'Press Enter to close this window') }
    exit $Code
}

function Get-TuttiService { Get-Service -Name $ServiceName -ErrorAction SilentlyContinue }

function Get-ServiceProcessId {
    $service = Get-CimInstance Win32_Service -Filter "Name='$ServiceName'" -ErrorAction SilentlyContinue
    if ($service) { [int]$service.ProcessId } else { 0 }
}

function Read-State {
    if (Test-Path -LiteralPath $StateFile) { Get-Content -LiteralPath $StateFile -Raw | ConvertFrom-Json }
}

function Write-State($State) {
    $State | ConvertTo-Json | Set-Content -LiteralPath $StateFile -Encoding ASCII
}

function Get-MachineArchitecture {
    # The registry, not the environment: an emulated PowerShell on arm64 reports AMD64.
    $key = 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Environment'
    switch ((Get-ItemProperty $key).PROCESSOR_ARCHITECTURE) {
        'ARM64' { 'arm64' }
        'AMD64' { 'x64' }
        default { throw "This computer's processor ($_) is not supported." }
    }
}

# Checks the release folder before anything is changed: complete, unaltered and for this processor.
function Read-Package([string]$Folder) {
    $file = Join-Path $Folder 'manifest.json'
    if (-not (Test-Path -LiteralPath $file)) {
        throw "There is no release here ($Folder has no manifest.json). Run the script from an unpacked release folder."
    }
    $manifest = Get-Content -LiteralPath $file -Raw | ConvertFrom-Json
    $machine = Get-MachineArchitecture
    if ($manifest.architecture -ne $machine) {
        throw "This release is for $($manifest.architecture), but this computer is $machine. Use the win-$machine release."
    }
    foreach ($entry in $manifest.files) {
        $path = Join-Path $Folder $entry.path
        if (-not (Test-Path -LiteralPath $path)) { throw "The release is incomplete: $($entry.path) is missing." }
        if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $entry.sha256) {
            throw "The release is damaged: $($entry.path) is not the file that was built."
        }
    }
    $manifest
}

# Fails, before anything is changed, if another program holds one of the ports.
function Assert-PortsFree([int[]]$Ports) {
    $ours = Get-ServiceProcessId
    $problems = @()
    foreach ($port in $Ports) {
        if ($port -eq 80 -or $port -eq 443) { $problems += "Port $port belongs to web servers. Choose another."; continue }
        $listeners = @(Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue)
        $others = @($listeners | Where-Object { $ours -eq 0 -or $_.OwningProcess -ne $ours })
        if ($others.Count -gt 0) {
            $owner = Get-Process -Id $others[0].OwningProcess -ErrorAction SilentlyContinue
            $name = if ($owner) { $owner.ProcessName } else { 'another program' }
            $problems += "Port $port is in use by $name (process $($others[0].OwningProcess))."
            continue
        }
        if ($listeners.Count -gt 0) { continue }
        # Windows can also reserve ranges of ports that nothing is listening on.
        foreach ($address in @([Net.IPAddress]::Any, [Net.IPAddress]::IPv6Any)) {
            $probe = New-Object Net.Sockets.TcpListener($address, $port)
            try { $probe.ExclusiveAddressUse = $true; $probe.Start(); $probe.Stop() }
            catch { $problems += "Port $port cannot be opened: Windows or another program holds it."; break }
        }
    }
    if (@($Ports | Sort-Object -Unique).Count -ne $Ports.Count) { $problems += 'The ports must differ from each other.' }
    if ($problems.Count -gt 0) {
        throw ("Nothing was changed.`n  " + ($problems -join "`n  ") + "`nChoose other ports with -Port, -SmtpPort or -Smtp25Port.")
    }
}

function Stop-TuttiService {
    if (-not (Get-TuttiService)) { return }
    # Disabled, so that a pending restart after a failure cannot start it while files are being replaced.
    Set-Service -Name $ServiceName -StartupType Disabled
    $id = Get-ServiceProcessId
    Stop-Service -Name $ServiceName -Force -ErrorAction SilentlyContinue
    if ($id -gt 0) {
        $process = Get-Process -Id $id -ErrorAction SilentlyContinue
        if ($process -and -not $process.WaitForExit(45000)) {
            Stop-Process -Id $id -Force
            [void]$process.WaitForExit(15000)
        }
    }
}

function Start-TuttiService {
    Set-Service -Name $ServiceName -StartupType Automatic
    Start-Service -Name $ServiceName
}

function Get-ServiceCommand($State, [switch]$LocalOnly) {
    $command = "`"$ServerExe`" --Data=`"$DataDir`" --Port=$($State.port) --SmtpPort=$($State.smtpPort)"
    if ($State.smtp25Port -gt 0) { $command += " --Smtp25Port=$($State.smtp25Port)" }
    if ($LocalOnly) { $command += ' --Listen=127.0.0.1' }
    $command
}

function Set-ServiceCommand([string]$Command) {
    $service = Get-CimInstance Win32_Service -Filter "Name='$ServiceName'"
    $result = Invoke-CimMethod -InputObject $service -MethodName Change -Arguments @{ PathName = $Command }
    if ($result.ReturnValue -ne 0) { throw "Windows could not change the service (code $($result.ReturnValue))." }
}

function Invoke-ServiceControl {
    $output = & "$env:SystemRoot\System32\sc.exe" @args
    if ($LASTEXITCODE -ne 0) { throw "sc.exe $($args[0]) failed: $output" }
}

function Register-TuttiService($State) {
    if (-not (Get-TuttiService)) {
        [void](New-Service -Name $ServiceName -BinaryPathName (Get-ServiceCommand $State) -DisplayName 'Tutti Mail' `
                -Description 'Private mail for the home network.' -StartupType Disabled)
    }
    else { Set-ServiceCommand (Get-ServiceCommand $State) }
    # A virtual account of its own: no password, no rights beyond its data folder.
    Invoke-ServiceControl config $ServiceName obj= $ServiceAccount
    Invoke-ServiceControl sidtype $ServiceName unrestricted
    Invoke-ServiceControl privs $ServiceName SeChangeNotifyPrivilege
    Invoke-ServiceControl failure $ServiceName reset= 86400 actions= restart/5000/restart/30000/restart/60000
    Invoke-ServiceControl failureflag $ServiceName 1
}

function Invoke-Icacls {
    $output = & "$env:SystemRoot\System32\icacls.exe" @args
    if ($LASTEXITCODE -ne 0) { throw "icacls failed: $output" }
}

# A folder that only the system, administrators and (if named) the service can read.
function Set-PrivateFolder([string]$Path, [switch]$ForService) {
    [void](New-Item -ItemType Directory -Force -Path $Path)
    $links = @(Get-Item -LiteralPath $Path -Force) + @(Get-ChildItem -LiteralPath $Path -Recurse -Force) |
        Where-Object { $_.Attributes -band [IO.FileAttributes]::ReparsePoint }
    if ($links) { throw "$Path contains a link to somewhere else. Remove it first." }
    Invoke-Icacls $Path /setowner '*S-1-5-32-544' /T /C /Q
    $identities = @('S-1-5-18', 'S-1-5-32-544')
    if ($ForService) {
        $identities += (New-Object Security.Principal.NTAccount $ServiceAccount).Translate([Security.Principal.SecurityIdentifier]).Value
    }
    $acl = New-Object Security.AccessControl.DirectorySecurity
    $acl.SetAccessRuleProtection($true, $false)
    foreach ($identity in $identities) {
        $sid = New-Object Security.Principal.SecurityIdentifier $identity
        $acl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule(
                    $sid, 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow')))
    }
    Set-Acl -LiteralPath $Path -AclObject $acl
    if (Get-ChildItem -LiteralPath $Path -Force) { Invoke-Icacls "$Path\*" /reset /T /C /Q }
}

# A data folder that someone without administrator rights made beforehand could hold their own keys.
function Assert-DataFolderTrusted {
    if (-not (Test-Path -LiteralPath $DataDir)) { return }
    if (-not (Get-ChildItem -LiteralPath $DataDir -Force)) { return }
    $owner = (Get-Acl -LiteralPath $DataDir).GetOwner([Security.Principal.SecurityIdentifier]).Value
    if ($owner -ne 'S-1-5-18' -and $owner -ne 'S-1-5-32-544' -and $owner -notlike 'S-1-5-80-*') {
        throw "$DataDir exists and was not made by this installer. Move it away, or check it and give it to Administrators."
    }
}

function Set-Firewall($State) {
    Remove-Firewall
    $ports = @{ 'TuttiMail-HTTPS' = $State.port; 'TuttiMail-SMTP' = $State.smtpPort; 'TuttiMail-SMTP25' = $State.smtp25Port }
    foreach ($rule in $FirewallRules) {
        if ($ports[$rule] -le 0) { continue }
        [void](New-NetFirewallRule -Name $rule -DisplayName "Tutti Mail ($($rule.Substring(10)))" -Group 'Tutti Mail' `
                -Direction Inbound -Action Allow -Protocol TCP -LocalPort $ports[$rule] -Program $ServerExe `
                -Profile Private -RemoteAddress LocalSubnet)
    }
}

function Remove-Firewall {
    foreach ($rule in $FirewallRules) { Remove-NetFirewallRule -Name $rule -ErrorAction SilentlyContinue }
}

function Open-RootStore {
    $store = New-Object Security.Cryptography.X509Certificates.X509Store('Root', 'LocalMachine')
    $store.Open('ReadWrite')
    $store
}

function Remove-Authority([string]$Thumbprint) {
    if (-not $Thumbprint) { return }
    $store = Open-RootStore
    try {
        foreach ($certificate in @($store.Certificates | Where-Object { $_.Thumbprint -eq $Thumbprint })) { $store.Remove($certificate) }
    }
    finally { $store.Close() }
}

# Trusts the server's own authority on this computer, and returns its thumbprint.
function Add-Authority([string]$PreviousThumbprint) {
    $file = Join-Path $DataDir 'certs\ca.crt'
    $deadline = (Get-Date).AddSeconds(60)
    while (-not (Test-Path -LiteralPath $file)) {
        if ((Get-Date) -gt $deadline) { throw 'The server did not make its certificate authority. See the Windows Application event log.' }
        Start-Sleep -Milliseconds 500
    }
    $certificate = New-Object Security.Cryptography.X509Certificates.X509Certificate2($file)
    if ($PreviousThumbprint -and $PreviousThumbprint -ne $certificate.Thumbprint) { Remove-Authority $PreviousThumbprint }
    $store = Open-RootStore
    try { $store.Add($certificate) } finally { $store.Close() }
    $certificate.Thumbprint
}

# Waits until the server answers over HTTPS, checked against this computer's trust store.
function Wait-Healthy([int]$Port, [string]$Version, [int]$Seconds = 60) {
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    $deadline = (Get-Date).AddSeconds($Seconds)
    $last = 'no answer'
    while ((Get-Date) -lt $deadline) {
        $service = Get-TuttiService
        if ($service -and $service.Status -eq 'Stopped') { $last = 'the service stopped'; break }
        try {
            $health = Invoke-RestMethod -Uri "https://127.0.0.1:$Port/api/v1/health" -TimeoutSec 5
            if ($health.status -eq 'ok' -and $health.version -eq $Version) { return }
            $last = "it answered as version $($health.version)"
        }
        catch { $last = $_.Exception.Message }
        Start-Sleep -Seconds 1
    }
    throw "The server is not healthy: $last. See the Windows Application event log."
}

function Copy-Release([string]$Source) {
    [void](New-Item -ItemType Directory -Force -Path $InstallDir)
    foreach ($folder in 'app', 'tools') {
        $target = Join-Path $InstallDir $folder
        if (Test-Path -LiteralPath $target) { Remove-Item -LiteralPath $target -Recurse -Force }
        Copy-Item -LiteralPath (Join-Path $Source $folder) -Destination $target -Recurse
        Get-ChildItem -LiteralPath $target -Recurse -File | Unblock-File
    }
    Copy-Scripts $Source
}

function Copy-Scripts([string]$Source) {
    foreach ($script in $InstalledScripts) {
        Copy-Item -LiteralPath (Join-Path $Source $script) -Destination $InstallDir -Force
        Unblock-File -LiteralPath (Join-Path $InstallDir $script)
    }
}

# The machine PATH, keeping its variables unexpanded, so that `tutti-mail` can be run by name.
function Set-ToolsOnPath([switch]$Remove) {
    $key = [Microsoft.Win32.Registry]::LocalMachine.OpenSubKey('SYSTEM\CurrentControlSet\Control\Session Manager\Environment', $true)
    try {
        $tools = Join-Path $InstallDir 'tools'
        $current = [string]$key.GetValue('Path', '', 'DoNotExpandEnvironmentNames')
        $parts = @($current -split ';' | Where-Object { $_ -and $_ -ne $tools })
        if (-not $Remove) { $parts += $tools }
        $key.SetValue('Path', ($parts -join ';'), 'ExpandString')
    }
    finally { $key.Close() }
}

function Show-Address($State) {
    $computer = [Net.Dns]::GetHostName().ToLowerInvariant()
    $setup = Invoke-RestMethod -Uri "https://127.0.0.1:$($State.port)/api/v1/setup" -TimeoutSec 10
    Write-Host ''
    Write-Host "Tutti Mail $($State.version) is running."
    Write-Host "  Address on your network:  https://$computer.local:$($State.port)"
    Write-Host "  Mail for programs (SMTP): $computer.local port $($State.smtpPort), STARTTLS"
    Write-Host "  Certificate fingerprint (SHA-256): $($setup.certificateSha256)"
    if (-not $setup.initialized) {
        Write-Host ''
        Write-Host "  FIRST RUN - open this link on THIS computer now, to create the owner account:"
        Write-Host "    https://localhost:$($State.port)/"
    }
    $public = @(Get-NetConnectionProfile -ErrorAction SilentlyContinue | Where-Object { $_.NetworkCategory -eq 'Public' })
    if ($public.Count -gt 0) {
        Write-Host ''
        Write-Warning ("Windows treats the network '$($public[0].Name)' as Public, so other computers cannot connect. " +
            'If this is your home network, set its profile to Private in Windows Settings, under Network & internet.')
    }
}
