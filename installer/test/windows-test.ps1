<#
.SYNOPSIS
The acceptance test of TM-060 on a real Windows computer that may be thrown away: a CI runner.
It installs a service, changes the firewall and trusts a certificate authority. Never run it on a computer you use.
.EXAMPLE
pwsh installer/test/windows-test.ps1 -Release dist/release/tutti-mail-0.1.0-win-x64 `
    -Newer dist/release/tutti-mail-0.1.1-win-x64 -Shell powershell
#>
#Requires -Version 7
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Release,
    [Parameter(Mandatory)][string]$Newer,
    # The shell that runs the installer scripts: powershell (5.1) or pwsh (7).
    [ValidateSet('powershell', 'pwsh')][string]$Shell = 'pwsh'
)

$ErrorActionPreference = 'Stop'
if (-not $env:CI) { throw 'This test changes the computer. It runs only in CI (the CI variable is not set).' }
$Release = (Resolve-Path $Release).Path
$Newer = (Resolve-Path $Newer).Path
$installDir = Join-Path $env:ProgramFiles 'tutti-mail'
$dataDir = Join-Path $env:ProgramData 'tutti-mail'
$backupDir = Join-Path $env:ProgramData 'tutti-mail-backups'
$computer = [Net.Dns]::GetHostName()
$url = "https://${computer}:8443"
$local = 'https://localhost:8443'

function Step([string]$Text) { Write-Host "`n=== $Text ===" }
function Assert([bool]$Condition, [string]$Message) {
    if (-not $Condition) { throw "FAILED: $Message" }
    Write-Host "ok  $Message"
}
# Runs a script of a release the way a person would, in the shell under test.
function Invoke-Script([string]$Folder, [string]$Script, [string[]]$Arguments = @()) {
    & $Shell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $Folder $Script) @Arguments | Out-Host
    return $LASTEXITCODE
}
function Get-Health { Invoke-RestMethod "$url/api/v1/health" -TimeoutSec 10 }
function Get-Authority { @(Get-ChildItem Cert:\LocalMachine\Root | Where-Object { $_.Subject -like '*tutti-mail authority*' }) }
function Get-Mail([string]$Subject) {
    $json = & "$installDir\tools\tutti-mail.exe" search "subject:$Subject" --json
    if ($LASTEXITCODE -ne 0) { throw 'tutti-mail search failed.' }
    $json -join "`n"
}

Step 'A taken port stops the install before anything changes (TM-060.2)'
$blocker = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Any, 8443)
$blocker.Start()
try { $code = Invoke-Script $Release 'install.ps1' }
finally { $blocker.Stop() }
Assert ($code -ne 0) 'install fails while port 8443 is taken'
Assert (-not (Get-Service TuttiMail -ErrorAction SilentlyContinue)) 'no service was made'
Assert (-not (Test-Path $installDir)) 'no program files were made'
Assert (-not (Test-Path $dataDir)) 'no data folder was made'
Assert ((Invoke-Script $Release 'install.ps1' @('-Port', '443')) -ne 0) 'port 443 is refused'

Step 'Install (TM-060.1)'
Assert ((Invoke-Script $Release 'install.ps1') -eq 0) 'install succeeds'
$service = Get-CimInstance Win32_Service -Filter "Name='TuttiMail'"
Assert ($service.State -eq 'Running') 'the service runs'
Assert ($service.StartMode -eq 'Auto') 'it starts with Windows'
Assert ($service.StartName -eq 'NT SERVICE\TuttiMail') 'it runs as its own virtual account'
Assert ((sc.exe qfailure TuttiMail | Out-String) -match 'RESTART') 'Windows restarts it after a failure'
$allowed = (Get-Acl $dataDir).Access.IdentityReference.Value
Assert (-not ($allowed -match 'Users|Everyone')) "only the system, administrators and the service read the data: $($allowed -join ', ')"
$rules = @(Get-NetFirewallRule -Group 'Tutti Mail')
Assert ($rules.Count -eq 2) 'two firewall rules'
foreach ($rule in $rules) {
    Assert ([string]$rule.Profile -eq 'Private') "$($rule.Name): Private profile only"
    Assert (($rule | Get-NetFirewallAddressFilter).RemoteAddress -eq 'LocalSubnet') "$($rule.Name): local subnet only"
}
Assert ((Get-Authority).Count -eq 1) 'the authority is trusted on this computer'
Assert ((Get-Health).status -eq 'ok') 'HTTPS answers to the computer name, with no certificate warning'
Assert ((Invoke-WebRequest "$url/" -TimeoutSec 10).Content -match '<app-root') 'the web app is served'
Assert ((& "$installDir\tools\tutti-mail.exe" --version) -match 'tutti-mail ') 'the command tool runs'

Step 'Install again: safe to run twice'
$thumbprint = (Get-Authority)[0].Thumbprint
Assert ((Invoke-Script $Release 'install.ps1') -eq 0) 'the second install succeeds'
Assert ((Get-Health).status -eq 'ok') 'still healthy'
Assert ((Get-Authority).Count -eq 1 -and (Get-Authority)[0].Thumbprint -eq $thumbprint) 'the same authority, once'
Assert (@(Get-NetFirewallRule -Group 'Tutti Mail').Count -eq 2) 'still two firewall rules'

Step 'Set up, send and read'
# Made up for this run and thrown away with the runner.
$password = [guid]::NewGuid().ToString('N')
$setup = Invoke-RestMethod "$local/api/v1/setup" -Method Post -ContentType 'application/json' -SessionVariable session `
    -Body (@{ localPart = 'quinntyne'; displayName = 'Quinntyne'; password = $password } | ConvertTo-Json)
$token = (Invoke-RestMethod "$local/api/v1/tokens" -Method Post -ContentType 'application/json' -WebSession $session `
        -Headers @{ 'X-CSRF-Token' = $setup.csrfToken } `
        -Body (@{ name = 'CI'; scopes = @('mail.read', 'mail.send') } | ConvertTo-Json)).token
$env:TMAIL_URL = $url
$env:TMAIL_TOKEN = $token
& "$installDir\tools\tutti-mail.exe" send --to quinntyne@home.arpa --subject FirstMessage --body 'Sent by the command tool.'
Assert ($LASTEXITCODE -eq 0) 'the command tool sends'
$smtp = [Net.Mail.SmtpClient]::new($computer, 587)
$smtp.EnableSsl = $true
$smtp.Credentials = [Net.NetworkCredential]::new('quinntyne@home.arpa', $token)
$smtp.Send('quinntyne@home.arpa', 'quinntyne@home.arpa', 'SecondMessage', 'Sent over SMTP with STARTTLS.')
$smtp.Dispose()
Start-Sleep -Seconds 3
Assert ((Get-Mail 'FirstMessage') -match 'FirstMessage') 'the message can be read'
Assert ((Get-Mail 'SecondMessage') -match 'SecondMessage') 'the SMTP message arrived'

Step 'Restart the service'
Restart-Service TuttiMail
Start-Sleep -Seconds 3
Assert ((Get-Mail 'FirstMessage') -match 'FirstMessage') 'mail is there after a restart'

Step 'Restart after failure'
$before = (Get-CimInstance Win32_Service -Filter "Name='TuttiMail'").ProcessId
Stop-Process -Id $before -Force
$deadline = (Get-Date).AddSeconds(60)
do {
    Start-Sleep -Seconds 2
    $after = (Get-CimInstance Win32_Service -Filter "Name='TuttiMail'").ProcessId
} until (($after -ne 0 -and $after -ne $before) -or (Get-Date) -gt $deadline)
Assert ($after -ne 0 -and $after -ne $before) 'Windows started it again'
Start-Sleep -Seconds 3
Assert ((Get-Health).status -eq 'ok') 'healthy after the restart'

Step 'Client trust script'
$fingerprint = (Invoke-RestMethod "$local/api/v1/setup").certificateSha256
Assert ((Invoke-Script $Release 'trust-windows.ps1' @('-Server', $computer, '-Fingerprint', ('0' * 64), '-Yes', '-Machine')) -ne 0) 'a wrong fingerprint is refused'
Assert ((Invoke-Script $Release 'trust-windows.ps1' @('-Server', $computer, '-CheckOnly')) -eq 0) 'check only works'
Assert ((Invoke-Script $Release 'trust-windows.ps1' @('-Server', $computer, '-Fingerprint', $fingerprint, '-Yes', '-Machine')) -eq 0) 'the right fingerprint is trusted and the connection tested'

Step 'Update (TM-060.3)'
$newVersion = (Get-Content "$Newer\manifest.json" -Raw | ConvertFrom-Json).version
Assert ((Invoke-Script $Newer 'update.ps1') -eq 0) 'update succeeds'
Assert ((Get-Health).version -eq $newVersion) "version $newVersion runs"
Assert ((Get-Mail 'FirstMessage') -match 'FirstMessage') 'mail is there after the update'
Assert (@(Get-ChildItem $backupDir -Filter 'pre-update-*.zip').Count -eq 1) 'a backup was taken first'
Assert ((Get-CimInstance Win32_Service -Filter "Name='TuttiMail'").PathName -notmatch 'Listen') 'it listens on the network again'
Assert ((Invoke-Script $Release 'update.ps1') -ne 0) 'an older release is refused'

Step 'A broken update rolls back'
$broken = Join-Path $env:RUNNER_TEMP 'broken-release'
if (Test-Path $broken) { Remove-Item -Recurse -Force $broken }
Copy-Item -Recurse $Newer $broken
Set-Content "$broken\app\TuttiMail.Server.dll" 'This is not a program.'
$manifest = Get-Content "$broken\manifest.json" -Raw | ConvertFrom-Json
$manifest.version = '9.9.9'
($manifest.files | Where-Object path -EQ 'app/TuttiMail.Server.dll').sha256 = (Get-FileHash "$broken\app\TuttiMail.Server.dll").Hash
$manifest | ConvertTo-Json -Depth 4 | Set-Content "$broken\manifest.json"
Assert ((Invoke-Script $broken 'update.ps1') -ne 0) 'the broken update reports failure'
Assert ((Get-Health).version -eq $newVersion) "version $newVersion runs again"
Assert ((Get-Mail 'FirstMessage') -match 'FirstMessage') 'mail is there after the roll back'
Assert ((Get-Mail 'SecondMessage') -match 'SecondMessage') 'all of it'
Assert (@(Get-ChildItem $env:ProgramData -Directory -Filter 'tutti-mail.failed-*').Count -eq 1) 'the data was restored from the backup'
Assert ((Get-CimInstance Win32_Service -Filter "Name='TuttiMail'").StartMode -eq 'Auto') 'and still starts with Windows'
Restart-Service TuttiMail
Start-Sleep -Seconds 3
Assert ((Get-Mail 'FirstMessage') -match 'FirstMessage') 'the restored data survives a restart'

Step 'Uninstall keeps mail (TM-060.3)'
Assert ((Invoke-Script $installDir 'uninstall.ps1') -eq 0) 'uninstall succeeds'
Assert (-not (Get-Service TuttiMail -ErrorAction SilentlyContinue)) 'the service is gone'
Assert (-not (Get-NetFirewallRule -Group 'Tutti Mail' -ErrorAction SilentlyContinue)) 'the firewall rules are gone'
Assert (-not (Test-Path $installDir)) 'the program files are gone'
Assert ((Get-Authority).Count -eq 0) 'the authority is no longer trusted'
Assert (Test-Path "$dataDir\mail.db") 'the mail is kept'
Assert ((Invoke-Script $Newer 'install.ps1') -eq 0) 'installing again succeeds'
Assert ((Get-Mail 'FirstMessage') -match 'FirstMessage') 'and the mail is back'

Step 'Uninstall and remove the data'
Assert ((Invoke-Script $installDir 'uninstall.ps1' @('-RemoveData', '-Force')) -eq 0) 'uninstall succeeds'
Assert (-not (Test-Path $dataDir)) 'the data is gone'
Assert (-not (Test-Path $backupDir)) 'the backups are gone'
Write-Host "`nAll installer checks passed with $Shell."
