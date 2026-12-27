<#
.SYNOPSIS
Installs Tutti Mail as a Windows service. Safe to run twice. See docs/install.md.
.EXAMPLE
powershell -ExecutionPolicy Bypass -File .\install.ps1
#>
[CmdletBinding()]
param(
    [ValidateRange(0, 65535)][int]$Port = 0,
    [ValidateRange(0, 65535)][int]$SmtpPort = 0,
    # Port 25 takes mail without sign-in from devices on the network. Off unless given; -1 turns it off again.
    [ValidateRange(-1, 65535)][int]$Smtp25Port = 0,
    [switch]$Elevated
)

. (Join-Path $PSScriptRoot 'common.ps1')

if (-not (Test-Administrator)) {
    [void]$PSBoundParameters.Remove('Elevated')
    exit (Invoke-Elevated $PSCommandPath $PSBoundParameters (
            'add the Tutti Mail service, its data folder and program files, open the firewall for your home network, ' +
            'and trust the certificate authority it makes.'))
}

try {
    # Everything up to the first change only reads.
    $manifest = Read-Package $PSScriptRoot
    $state = Read-State
    $service = Get-TuttiService
    if ($state -and $state.version -ne $manifest.version) {
        throw "Version $($state.version) is installed. To move to $($manifest.version), run update.ps1 instead."
    }
    if ($service -and -not $state) {
        $image = (Get-CimInstance Win32_Service -Filter "Name='$ServiceName'").PathName
        if ($image -notlike "*$ServerExe*") { throw "Another service is already called $ServiceName. Nothing was changed." }
    }
    $wanted = [pscustomobject]@{
        version      = $manifest.version
        port         = if ($Port) { $Port } elseif ($state) { $state.port } else { 8443 }
        smtpPort     = if ($SmtpPort) { $SmtpPort } elseif ($state) { $state.smtpPort } else { 587 }
        smtp25Port   = if ($Smtp25Port -lt 0) { 0 } elseif ($Smtp25Port) { $Smtp25Port } elseif ($state) { $state.smtp25Port } else { 0 }
        caThumbprint = if ($state) { $state.caThumbprint } else { '' }
    }
    $ports = @($wanted.port, $wanted.smtpPort)
    if ($wanted.smtp25Port) { $ports += $wanted.smtp25Port }
    Assert-PortsFree $ports
    Assert-DataFolderTrusted

    Write-Host "Installing Tutti Mail $($manifest.version) ($($manifest.architecture))."
    Stop-TuttiService
    if ($PSScriptRoot -ne $InstallDir) { Copy-Release $PSScriptRoot }
    Register-TuttiService $wanted
    Set-PrivateFolder $DataDir -ForService
    Set-PrivateFolder $BackupDir
    Write-State $wanted
    if (-not [Diagnostics.EventLog]::SourceExists($EventSource)) {
        [Diagnostics.EventLog]::CreateEventSource($EventSource, 'Application')
    }
    Set-Firewall $wanted
    Set-ToolsOnPath
    Start-TuttiService
    $wanted.caThumbprint = Add-Authority $wanted.caThumbprint
    Write-State $wanted
    Wait-Healthy $wanted.port $wanted.version
    Show-Address $wanted
}
catch {
    Write-Host ''
    Write-Host "Install failed: $($_.Exception.Message)" -ForegroundColor Red
    Exit-Script 1 -Elevated:$Elevated
}
Exit-Script 0 -Elevated:$Elevated
