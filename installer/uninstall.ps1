<#
.SYNOPSIS
Removes Tutti Mail. Mail, keys and backups are kept unless -RemoveData is given.
.EXAMPLE
powershell -ExecutionPolicy Bypass -File "C:\Program Files\tutti-mail\uninstall.ps1"
#>
[CmdletBinding()]
param(
    [switch]$RemoveData,
    # With -RemoveData, do not ask for confirmation.
    [switch]$Force,
    [switch]$Elevated
)

. (Join-Path $PSScriptRoot 'common.ps1')

if (-not (Test-Administrator)) {
    [void]$PSBoundParameters.Remove('Elevated')
    exit (Invoke-Elevated $PSCommandPath $PSBoundParameters (
            'remove the Tutti Mail service, its program files, firewall rules and trusted certificate authority.'))
}

try {
    if ($RemoveData -and -not $Force) {
        Write-Host "This deletes all mail, accounts, keys and backups in $DataDir and $BackupDir. It cannot be undone."
        if ((Read-Host "Type 'remove' to delete them") -cne 'remove') { throw 'Not confirmed. Nothing was changed.' }
    }
    $state = Read-State
    $service = Get-TuttiService
    if ($service) {
        $image = (Get-CimInstance Win32_Service -Filter "Name='$ServiceName'").PathName
        if ($image -notlike "*$ServerExe*") { throw "The service $ServiceName is not this program's. Nothing was changed." }
        Stop-TuttiService
        Invoke-ServiceControl delete $ServiceName
    }
    Remove-Firewall
    if ($state) { Remove-Authority $state.caThumbprint }
    if ([Diagnostics.EventLog]::SourceExists($EventSource)) { [Diagnostics.EventLog]::DeleteEventSource($EventSource) }
    Set-ToolsOnPath -Remove
    # The script may be running from the folder it removes.
    Set-Location -LiteralPath $env:SystemRoot
    if (Test-Path -LiteralPath $InstallDir) { Remove-Item -LiteralPath $InstallDir -Recurse -Force }
    if ($RemoveData) {
        $folders = @($DataDir, $BackupDir) + @(Get-ChildItem -LiteralPath $env:ProgramData -Directory -Filter 'tutti-mail.failed-*' |
                ForEach-Object { $_.FullName })
        foreach ($folder in $folders) {
            if (Test-Path -LiteralPath $folder) { Remove-Item -LiteralPath $folder -Recurse -Force }
        }
        Write-Host 'Tutti Mail and all its mail were removed.'
    }
    else {
        Write-Host "Tutti Mail was removed. Your mail and keys are kept in $DataDir, backups in $BackupDir."
        Write-Host 'Installing again brings them back.'
    }
}
catch {
    Write-Host ''
    Write-Host "Uninstall failed: $($_.Exception.Message)" -ForegroundColor Red
    Exit-Script 1 -Elevated:$Elevated
}
Exit-Script 0 -Elevated:$Elevated
