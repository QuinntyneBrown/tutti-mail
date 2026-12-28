<#
.SYNOPSIS
Builds everything a GitHub release holds: the Windows server packages (build.ps1), the tutti-mail client
tools for macOS and Windows with their trust scripts, and SHA256SUMS.txt. Needs PowerShell 7, Node.js,
the .NET 10 SDK and tar.
.EXAMPLE
pwsh installer/build-release.ps1
#>
#Requires -Version 7
[CmdletBinding()]
param([string]$Output)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
if (-not $Output) { $Output = Join-Path $root 'dist/release' }
$Output = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Output)
$version = ([xml](Get-Content -Raw "$root/Directory.Build.props")).Project.PropertyGroup.Version
if (Test-Path $Output) { Remove-Item -Recurse -Force $Output }

& "$PSScriptRoot/build.ps1" -Output $Output

$env:COPYFILE_DISABLE = '1' # No macOS metadata files in the archives.
$targets = @{ 'macos-arm64' = 'osx-arm64'; 'macos-x64' = 'osx-x64'; 'win-arm64' = 'win-arm64'; 'win-x64' = 'win-x64' }
foreach ($name in $targets.Keys | Sort-Object) {
    $runtime = $targets[$name]
    $work = Join-Path $Output "tools-$name"
    $folder = Join-Path $work 'tutti-mail-tools'
    dotnet publish "$root/tools/src/TuttiMail.Cli" --artifacts-path (Join-Path $work 'build') `
        "-p:PathMap=$root$([IO.Path]::DirectorySeparatorChar)=/src/" --configuration Release --runtime $runtime --self-contained true --nologo `
        -p:PublishSingleFile=true -p:DebugType=none -p:DebugSymbols=false --output $folder | Out-Host
    if ($LASTEXITCODE -ne 0) { throw "Publishing the client tool for $name failed." }
    $trust = if ($name -like 'macos-*') { 'trust-macos.sh' } else { 'trust-windows.ps1' }
    Copy-Item "$PSScriptRoot/$trust", "$root/LICENSE", "$root/docs/tutti.md" $folder
    if (Get-ChildItem $folder -File | Where-Object { [Text.Encoding]::Latin1.GetString([IO.File]::ReadAllBytes($_.FullName)).Contains($root) }) {
        throw "The client tool for $name holds the build path."
    }
    $archive = Join-Path $Output "tutti-mail-tools-$version-$name"
    if ($name -like 'macos-*') {
        # The owner is replaced: the archive would otherwise name the account that built it.
        tar --uid 0 --gid 0 --uname root --gname root -czf "$archive.tar.gz" -C $work 'tutti-mail-tools'
        if ($LASTEXITCODE -ne 0) { throw "Packing the client tool for $name failed." }
    }
    else {
        [IO.Compression.ZipFile]::CreateFromDirectory($folder, "$archive.zip", [IO.Compression.CompressionLevel]::Optimal, $true)
    }
    Remove-Item -Recurse -Force $work
}

# The format `shasum -a 256 -c` reads.
$lines = Get-ChildItem $Output -File | Where-Object Name -Match '\.(zip|tar\.gz)$' | Sort-Object Name |
    ForEach-Object { "$((Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant())  $($_.Name)" }
[IO.File]::WriteAllText((Join-Path $Output 'SHA256SUMS.txt'), ($lines -join "`n") + "`n")
$lines
