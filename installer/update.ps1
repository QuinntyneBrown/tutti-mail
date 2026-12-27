<#
.SYNOPSIS
Updates an installed Tutti Mail from this release folder: backup first, roll back if the new version is not healthy.
.EXAMPLE
powershell -ExecutionPolicy Bypass -File .\update.ps1
#>
[CmdletBinding()]
param([switch]$Elevated)

. (Join-Path $PSScriptRoot 'common.ps1')

if (-not (Test-Administrator)) {
    exit (Invoke-Elevated $PSCommandPath @{} 'stop the Tutti Mail service, back up its data and replace its program files.')
}

$previousApp = Join-Path $InstallDir 'app.previous'
$previousTools = Join-Path $InstallDir 'tools.previous'

function Restore-Folder([string]$Previous, [string]$Current) {
    if (-not (Test-Path -LiteralPath $Previous)) { return }
    if (Test-Path -LiteralPath $Current) { Remove-Item -LiteralPath $Current -Recurse -Force }
    Move-Item -LiteralPath $Previous -Destination $Current
}

try {
    $manifest = Read-Package $PSScriptRoot
    $state = Read-State
    if (-not $state -or -not (Get-TuttiService)) { throw 'Tutti Mail is not installed here. Run install.ps1 instead.' }
    if ($PSScriptRoot -eq $InstallDir) { throw 'Run update.ps1 from the folder of the new release.' }
    if ([version]$manifest.version -lt [version]$state.version) {
        throw "Version $($state.version) is installed, which is newer than $($manifest.version). Older releases cannot read newer data."
    }
    # An update that was cut off, by a restart for instance, left the old program beside the new one.
    if (Test-Path -LiteralPath $previousApp) {
        Stop-TuttiService
        Restore-Folder $previousApp $AppDir
        Restore-Folder $previousTools (Join-Path $InstallDir 'tools')
    }

    Write-Host "Updating Tutti Mail from $($state.version) to $($manifest.version)."
    Stop-TuttiService
    Set-PrivateFolder $BackupDir
    $backup = Join-Path $BackupDir ("pre-update-{0}-{1}.zip" -f $state.version, (Get-Date -Format 'yyyyMMdd-HHmmss'))
    # Taken with the server stopped, so that no mail can arrive after it.
    & $ServerExe backup $backup "--Data=$DataDir" | Out-Host
    if ($LASTEXITCODE -ne 0) {
        Start-TuttiService
        throw 'The backup failed, so nothing was updated. Check the disk space.'
    }
}
catch {
    Write-Host ''
    Write-Host "Update failed: $($_.Exception.Message)" -ForegroundColor Red
    $service = Get-TuttiService
    if ($service -and $service.Status -ne 'Running' -and (Test-Path -LiteralPath $ServerExe)) { Start-TuttiService }
    Exit-Script 1 -Elevated:$Elevated
}

$changed = $false
try {
    Move-Item -LiteralPath $AppDir -Destination $previousApp
    if (Test-Path -LiteralPath (Join-Path $InstallDir 'tools')) {
        Move-Item -LiteralPath (Join-Path $InstallDir 'tools') -Destination $previousTools
    }
    foreach ($folder in 'app', 'tools') {
        Copy-Item -LiteralPath (Join-Path $PSScriptRoot $folder) -Destination (Join-Path $InstallDir $folder) -Recurse
        Get-ChildItem -LiteralPath (Join-Path $InstallDir $folder) -Recurse -File | Unblock-File
    }
    # Loopback only while it is being tried, so that no mail from the network arrives in data that may be rolled back.
    Set-ServiceCommand (Get-ServiceCommand $state -LocalOnly)
    $changed = $true
    Start-TuttiService
    Wait-Healthy $state.port $manifest.version

    Stop-TuttiService
    Set-ServiceCommand (Get-ServiceCommand $state)
    Start-TuttiService
    Wait-Healthy $state.port $manifest.version
}
catch {
    Write-Host ''
    Write-Host "The new version did not work: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Rolling back to $($state.version)."
    try {
        Stop-TuttiService
        Restore-Folder $previousApp $AppDir
        Restore-Folder $previousTools (Join-Path $InstallDir 'tools')
        if ($changed) {
            # The new version may have changed the database, so the data goes back too.
            $failed = "$DataDir.failed-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
            Move-Item -LiteralPath $DataDir -Destination $failed
            & $ServerExe restore $backup "--Data=$DataDir" | Out-Host
            if ($LASTEXITCODE -ne 0) { throw "The data could not be restored. It is in $failed, and the backup is $backup." }
            Set-PrivateFolder $DataDir -ForService
            Write-Host "The data as the new version left it was kept in $failed."
        }
        Set-ServiceCommand (Get-ServiceCommand $state)
        Start-TuttiService
        Wait-Healthy $state.port $state.version
        Write-Host "Rolled back. Version $($state.version) is running. The backup is $backup."
    }
    catch {
        Write-Host "The roll back also failed: $($_.Exception.Message)" -ForegroundColor Red
        Write-Host "Your mail is in the backup $backup. See docs/install.md, 'If an update fails'."
    }
    Exit-Script 1 -Elevated:$Elevated
}

# The update is good. Nothing below may undo it.
$state.version = $manifest.version
Write-State $state
Copy-Scripts $PSScriptRoot
foreach ($folder in $previousApp, $previousTools) {
    if (Test-Path -LiteralPath $folder) { Remove-Item -LiteralPath $folder -Recurse -Force -ErrorAction SilentlyContinue }
}
# The three newest backups from updates are kept.
Get-ChildItem -LiteralPath $BackupDir -Filter 'pre-update-*.zip' | Sort-Object LastWriteTime -Descending |
    Select-Object -Skip 3 | Remove-Item -Force
Write-Host "The backup taken before the update is $backup."
Show-Address $state
Exit-Script 0 -Elevated:$Elevated
