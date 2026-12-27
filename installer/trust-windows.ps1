<#
.SYNOPSIS
Trusts a Tutti Mail server's certificate authority on this Windows computer, after you check its fingerprint.
.EXAMPLE
powershell -ExecutionPolicy Bypass -File .\trust-windows.ps1 -Server mailserver.local
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][ValidatePattern('^[A-Za-z0-9.-]+$')][string]$Server,
    [ValidateRange(1, 65535)][int]$Port = 8443,
    # The fingerprint the server computer printed. If given, any other one is refused.
    [string]$Fingerprint = '',
    # Trust for every user of this computer (needs administrator rights). Otherwise only for you.
    [switch]$Machine,
    # Do not ask. Only together with -Fingerprint.
    [switch]$Yes,
    # Only show the fingerprint and test; change nothing.
    [switch]$CheckOnly
)

$ErrorActionPreference = 'Stop'
$url = "https://${Server}:$Port"
$file = Join-Path ([IO.Path]::GetTempPath()) ("tutti-mail-ca-" + [guid]::NewGuid().ToString('N') + '.crt')

try {
    if ($Yes -and -not $Fingerprint) { throw '-Yes needs -Fingerprint: something has to be checked.' }
    # Not trusted yet, so only the public certificate is fetched without checking. The fingerprint is the check.
    & "$env:SystemRoot\System32\curl.exe" --silent --show-error --fail --insecure --max-time 15 --output $file "$url/api/v1/setup/ca.crt"
    if ($LASTEXITCODE -ne 0) { throw "Could not reach $url. Check the name, the port and that both computers are on the same network." }
    $certificate = New-Object Security.Cryptography.X509Certificates.X509Certificate2($file)
    $sha = [Security.Cryptography.SHA256]::Create()
    try { $actual = ([BitConverter]::ToString($sha.ComputeHash($certificate.RawData))).Replace('-', '') }
    finally { $sha.Dispose() }

    Write-Host "Server:      $url"
    Write-Host "Authority:   $($certificate.Subject)"
    Write-Host "Fingerprint (SHA-256): $actual"
    if ($Fingerprint -and ($Fingerprint -replace '[^0-9A-Fa-f]', '') -ne $actual) {
        throw 'The fingerprint does not match the one you gave. Do not trust this server. Nothing was changed.'
    }
    if ($CheckOnly) { Write-Host 'Check only: nothing was changed.'; exit 0 }
    if (-not $Yes) {
        Write-Host ''
        Write-Host 'Compare it with the fingerprint shown on the server computer. Trust it only if every character matches.'
        if ((Read-Host "Type 'yes' to trust this authority") -cne 'yes') { throw 'Not trusted. Nothing was changed.' }
    }
    $location = if ($Machine) { 'LocalMachine' } else { 'CurrentUser' }
    $store = New-Object Security.Cryptography.X509Certificates.X509Store('Root', $location)
    # For the current user, Windows asks once more in a window of its own.
    $store.Open('ReadWrite')
    try { $store.Add($certificate) } finally { $store.Close() }

    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    $health = Invoke-RestMethod -Uri "$url/api/v1/health" -TimeoutSec 15
    if ($health.status -ne 'ok') { throw 'The server answered, but it is not healthy.' }
    Write-Host "Trusted, and the connection works: Tutti Mail $($health.version) at $url"
}
catch {
    Write-Host "Failed: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
finally {
    if (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file -Force }
}
exit 0
