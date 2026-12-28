<#
.SYNOPSIS
Builds the Windows releases: self-contained server, web app and command tool for arm64 and x64,
with every program file's architecture checked. Needs PowerShell 7, Node.js and the .NET 10 SDK.
.EXAMPLE
pwsh installer/build.ps1
#>
#Requires -Version 7
[CmdletBinding()]
param(
    [ValidateSet('arm64', 'x64')][string[]]$Architecture = @('arm64', 'x64'),
    # Three numbers. The default is the one in Directory.Build.props.
    [ValidatePattern('^\d+\.\d+\.\d+$')][string]$Version,
    [string]$Output
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
if (-not $Output) { $Output = Join-Path $root 'dist/release' }
$Output = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Output)
if (-not $Version) { $Version = ([xml](Get-Content -Raw "$root/Directory.Build.props")).Project.PropertyGroup.Version }
$env:DOTNET_CLI_TELEMETRY_OPTOUT = '1'
$env:NG_CLI_ANALYTICS = 'false'

function Invoke-Tool([string]$Name, [scriptblock]$Command) {
    & $Command | Out-Host
    if ($LASTEXITCODE -ne 0) { throw "$Name failed." }
}

# A release must not tell anyone where it was built: that path can hold the builder's name.
function Assert-NoBuildPath([string]$Folder) {
    $leaks = Get-ChildItem -Path $Folder -Recurse -File | Where-Object {
        [Text.Encoding]::Latin1.GetString([IO.File]::ReadAllBytes($_.FullName)).Contains($root)
    }
    if ($leaks) { throw "These files hold the build path: $($leaks.Name -join ', ')" }
}

# Native code and precompiled assemblies must be for the target; only portable (IL only) ones may say x86.
function Test-Architecture([string]$Folder, [string]$Target) {
    $wanted = @{ arm64 = 'Arm64'; x64 = 'Amd64' }[$Target]
    $counts = @{ $wanted = 0; portable = 0 }
    $wrong = @()
    foreach ($file in Get-ChildItem -Path $Folder -Recurse -File -Include *.exe, *.dll) {
        $stream = [IO.File]::OpenRead($file.FullName)
        try {
            $reader = [Reflection.PortableExecutable.PEReader]::new($stream)
            $machine = [string]$reader.PEHeaders.CoffHeader.Machine
            $cor = $reader.PEHeaders.CorHeader
            if ($machine -eq $wanted) { $counts[$wanted]++ }
            elseif ($machine -eq 'I386' -and $cor -and ($cor.Flags -band [Reflection.PortableExecutable.CorFlags]::ILOnly) -and
                -not ($cor.Flags -band [Reflection.PortableExecutable.CorFlags]::Requires32Bit)) { $counts.portable++ }
            else { $wrong += "$($file.Name) is $machine" }
        }
        finally { $stream.Dispose() }
    }
    if ($wrong) { throw "Not all files are for ${Target}: $($wrong -join ', ')" }
    foreach ($needed in 'app/TuttiMail.Server.exe', 'app/e_sqlite3.dll', 'tools/tutti-mail.exe', 'app/wwwroot/index.html') {
        if (-not (Test-Path (Join-Path $Folder $needed))) { throw "The release has no $needed." }
    }
    Assert-NoBuildPath $Folder
    Write-Host "Architecture checked for ${Target}: $($counts[$wanted]) $wanted files, $($counts.portable) portable assemblies, none other."
}

if (-not (Test-Path "$root/node_modules/@angular/cli")) { Invoke-Tool 'npm ci' { npm --prefix $root ci } }
Push-Location "$root/web"
try {
    $angular = node -e "console.log(require.resolve('@angular/cli/bin/ng.js'))"
    Invoke-Tool 'The web build' { node $angular build }
}
finally { Pop-Location }

[void](New-Item -ItemType Directory -Force $Output)
foreach ($target in $Architecture) {
    $name = "tutti-mail-$Version-win-$target"
    $folder = Join-Path $Output $name
    if (Test-Path $folder) { Remove-Item -Recurse -Force $folder }
    # A new build folder, so that nothing compiled with local paths in it is reused, and the source path is hidden.
    $artifacts = Join-Path ([IO.Path]::GetTempPath()) "tutti-mail-build-$([guid]::NewGuid().ToString('N'))"
    $publish = @('--artifacts-path', $artifacts, "-p:PathMap=$root$([IO.Path]::DirectorySeparatorChar)=/src/", '--configuration', 'Release', '--runtime', "win-$target", '--self-contained', 'true', '--nologo',
        "-p:Version=$Version", '-p:DebugType=none', '-p:DebugSymbols=false')
    Invoke-Tool 'Publishing the server' { dotnet publish "$root/server/src/TuttiMail.Server" @publish --output "$folder/app" }
    Invoke-Tool 'Publishing the command tool' { dotnet publish "$root/tools/src/TuttiMail.Cli" @publish --output "$folder/tools" }
    [void](New-Item -ItemType Directory -Force "$folder/app/wwwroot")
    Copy-Item -Recurse -Force "$root/web/dist/browser/*" "$folder/app/wwwroot"
    foreach ($script in 'install.ps1', 'update.ps1', 'uninstall.ps1', 'common.ps1', 'trust-windows.ps1', 'trust-macos.sh') {
        Copy-Item "$PSScriptRoot/$script" $folder
    }
    Copy-Item "$root/docs/install.md", "$root/LICENSE" $folder
    Remove-Item -Recurse -Force $artifacts
    Test-Architecture $folder $target

    $files = Get-ChildItem -Path $folder -Recurse -File | Sort-Object FullName | ForEach-Object {
        [ordered]@{
            path   = [IO.Path]::GetRelativePath($folder, $_.FullName).Replace('\', '/')
            sha256 = (Get-FileHash $_.FullName -Algorithm SHA256).Hash
        }
    }
    [ordered]@{ version = $Version; architecture = $target; files = @($files) } |
        ConvertTo-Json -Depth 4 | Set-Content "$folder/manifest.json"

    $zip = "$folder.zip"
    if (Test-Path $zip) { Remove-Item -Force $zip }
    [IO.Compression.ZipFile]::CreateFromDirectory($folder, $zip, [IO.Compression.CompressionLevel]::Optimal, $true)
    Write-Host "$zip"
    Write-Host "  SHA-256 $((Get-FileHash $zip -Algorithm SHA256).Hash)"
}
