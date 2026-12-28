<#
.SYNOPSIS
Smoke test of a release, following docs/setup-m5.md: install, make both accounts, send each way, turn off
password-free sign-in, back up and uninstall. It changes the computer, so it runs only in CI.
.EXAMPLE
pwsh installer/test/smoke.ps1 -Release dist/release/tutti-mail-1.0.0-win-x64
.EXAMPLE
pwsh installer/test/smoke.ps1 -Download   # runs the guide's own download block against GitHub
#>
#Requires -Version 7
[CmdletBinding()]
param([string]$Release, [switch]$Download)

$ErrorActionPreference = 'Stop'
if (-not $env:CI) { throw 'This test changes the computer. It runs only in CI (the CI variable is not set).' }
$guide = Get-Content -Raw (Join-Path $PSScriptRoot '../../docs/setup-m5.md')

function Assert([bool]$Condition, [string]$Message) {
    if (-not $Condition) { throw "FAILED: $Message" }
    Write-Host "ok  $Message"
}
# A block of the guide, run in Windows PowerShell as a person would paste it.
function Invoke-Guide([string]$Name, [string]$After = '') {
    $match = [regex]::Match($guide, "<!-- smoke: $Name -->\r?\n``````powershell\r?\n(.*?)\r?\n``````", 'Singleline')
    if (-not $match.Success) { throw "The guide has no block '$Name'." }
    $file = Join-Path $env:RUNNER_TEMP "guide-$Name.ps1"
    Set-Content $file ("`$ErrorActionPreference = 'Stop'`n" + $match.Groups[1].Value + "`n" + $After)
    powershell -NoProfile -ExecutionPolicy Bypass -File $file | Out-Host
    Assert ($LASTEXITCODE -eq 0) "the guide's '$Name' block runs"
}

if ($Download) {
    $where = Join-Path $env:RUNNER_TEMP 'release-folder.txt'
    Invoke-Guide 'download' "(Get-Location).Path | Set-Content '$where'"
    $Release = (Get-Content $where).Trim()
}
$Release = (Resolve-Path $Release).Path
$version = (Get-Content "$Release\manifest.json" -Raw | ConvertFrom-Json).version
$local = 'https://localhost:8443'
$url = "https://$([Net.Dns]::GetHostName()):8443"
$tool = Join-Path $env:ProgramFiles 'tutti-mail\tools\tutti-mail.exe'

powershell -NoProfile -ExecutionPolicy Bypass -File "$Release\install.ps1" | Out-Host
Assert ($LASTEXITCODE -eq 0) 'the package installs'
Assert ((Invoke-RestMethod "$url/api/v1/health").version -eq $version) "version $version answers over HTTPS to the computer name"

# Passwords are made up for this run and thrown away with the runner.
$passwords = @{ quinntyne = [guid]::NewGuid().ToString('N'); tutti = [guid]::NewGuid().ToString('N') }
$owner = Invoke-RestMethod "$local/api/v1/setup" -Method Post -ContentType 'application/json' -SessionVariable ownerSession `
    -Body (@{ localPart = 'quinntyne'; displayName = 'Quinntyne'; password = $passwords.quinntyne } | ConvertTo-Json)
[void](Invoke-RestMethod "$local/api/v1/accounts" -Method Post -ContentType 'application/json' -WebSession $ownerSession `
        -Headers @{ 'X-CSRF-Token' = $owner.csrfToken } `
        -Body (@{ localPart = 'tutti'; displayName = 'Tutti'; password = $passwords.tutti } | ConvertTo-Json))
Assert $true 'the accounts quinntyne and tutti exist'

function Get-LocalSignIn {
    (Invoke-WebRequest "$local/api/v1/session/local" -Method Post -Headers @{ Origin = $local } -SkipHttpErrorCheck).StatusCode
}
Assert ((Get-LocalSignIn) -eq 200) 'password-free sign-in is on by default'
Invoke-Guide 'signin-off'
Start-Sleep -Seconds 3
Assert ((Get-LocalSignIn) -eq 403) 'and off after the guide turns it off'

function New-MailToken([string]$Name) {
    $session = $null
    $signedIn = Invoke-RestMethod "$local/api/v1/session" -Method Post -ContentType 'application/json' -SessionVariable session `
        -Body (@{ address = "$Name@home.arpa"; password = $passwords[$Name] } | ConvertTo-Json)
    (Invoke-RestMethod "$local/api/v1/tokens" -Method Post -ContentType 'application/json' -WebSession $session `
        -Headers @{ 'X-CSRF-Token' = $signedIn.csrfToken } `
        -Body (@{ name = 'Smoke'; scopes = @('mail.read', 'mail.send', 'mail.modify') } | ConvertTo-Json)).token
}
$tokens = @{ quinntyne = New-MailToken 'quinntyne'; tutti = New-MailToken 'tutti' }
$env:TMAIL_URL = $url
foreach ($pair in @(@('tutti', 'quinntyne', 'FromTutti'), @('quinntyne', 'tutti', 'ToTutti'))) {
    $from, $to, $subject = $pair
    $env:TMAIL_TOKEN = $tokens[$from]
    & $tool send --to "$to@home.arpa" --subject $subject --body 'Smoke test.'
    Assert ($LASTEXITCODE -eq 0) "$from sends to $to"
    $env:TMAIL_TOKEN = $tokens[$to]
    & $tool wait-for --subject $subject --include-unread --timeout 60
    Assert ($LASTEXITCODE -eq 0) "$to receives it"
}

# The tool server Tutti starts.
$env:TMAIL_TOKEN = $tokens.tutti
$requests = @(
    '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"smoke","version":"1"}}}'
    '{"jsonrpc":"2.0","method":"notifications/initialized"}'
    '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'
)
# As a client does: input stays open until the answer has come.
$start = [Diagnostics.ProcessStartInfo]::new($tool, 'mcp')
$start.RedirectStandardInput = $true
$start.RedirectStandardOutput = $true
$start.UseShellExecute = $false
$server = [Diagnostics.Process]::Start($start)
$list = $null
try {
    foreach ($request in $requests) { $server.StandardInput.WriteLine($request) }
    $server.StandardInput.Flush()
    while (-not $list) {
        $read = $server.StandardOutput.ReadLineAsync()
        if (-not $read.Wait(30000) -or $null -eq $read.Result) { break }
        $answer = $read.Result | ConvertFrom-Json
        if ($answer.PSObject.Properties['id'] -and $answer.id -eq 2) { $list = $answer }
    }
}
finally {
    $server.StandardInput.Close()
    if (-not $server.WaitForExit(15000)) { $server.Kill() }
}
Assert (@($list.result.tools).Count -eq 8) 'the tool server offers eight tools'

$backup = Join-Path $env:RUNNER_TEMP 'smoke-backup.zip'
& (Join-Path $env:ProgramFiles 'tutti-mail\app\TuttiMail.Server.exe') backup $backup
Assert ($LASTEXITCODE -eq 0 -and (Test-Path $backup)) 'a backup of the running server'

powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $env:ProgramFiles 'tutti-mail\uninstall.ps1') -RemoveData -Force | Out-Host
Assert ($LASTEXITCODE -eq 0) 'uninstall succeeds'
Assert (-not (Get-Service TuttiMail -ErrorAction SilentlyContinue)) 'the service is gone'
Assert (-not (Test-Path (Join-Path $env:ProgramData 'tutti-mail'))) 'the data is gone'
Remove-Item $backup
Write-Host "`nThe smoke test of $version passed."
