param(
    [ValidatePattern('^[a-p]{32}$')]
    [string]$ExtensionId,
    [switch]$CheckOnly
)

$ErrorActionPreference = 'Stop'

$required = @(
    @{ Name = 'node.exe'; VersionArgs = @('--version') }
    @{ Name = 'yt-dlp.exe'; VersionArgs = @('--ignore-config', '--no-plugin-dirs', '--js-runtimes', 'node', '--version') }
    @{ Name = 'ffmpeg.exe'; VersionArgs = @('-version') }
    @{ Name = 'ffprobe.exe'; VersionArgs = @('-version') }
)

foreach ($dependency in $required) {
    $command = Get-Command $dependency.Name -CommandType Application -ErrorAction SilentlyContinue |
        Select-Object -First 1
    if (-not $command) {
        throw "Install $($dependency.Name) and add its folder to PATH."
    }
    $versionArgs = $dependency.VersionArgs
    $versionOutput = & $command.Source @versionArgs
    if ($LASTEXITCODE -ne 0) {
        throw "$($dependency.Name) failed its version check. Install a working copy and try again."
    }
    $versionLine = $versionOutput | Select-Object -First 1
    if ($dependency.Name -eq 'node.exe') {
        $nodeVersion = [version]($versionLine -replace '^v', '')
        if ($nodeVersion -lt [version]'22.12') {
            throw 'Install Node.js 22.12 or newer to build and run the extension.'
        }
    }
    Write-Host "$($dependency.Name) is available ($versionLine)"
}

if ($CheckOnly) { return }

$hostDirectory = $PSScriptRoot
if (-not $hostDirectory) {
    $currentDirectory = (Get-Location -PSProvider FileSystem).ProviderPath
    $hostDirectory = @($currentDirectory, (Join-Path $currentDirectory 'localapp')) |
        Where-Object {
            (Test-Path -LiteralPath (Join-Path $_ 'nativemessaging.json') -PathType Leaf) -and
            (Test-Path -LiteralPath (Join-Path $_ 'run.bat') -PathType Leaf)
        } |
        Select-Object -First 1
    if (-not $hostDirectory) {
        throw 'Run setup.ps1 as a script file, or change to the repository root or localapp folder before pasting it.'
    }
}

$dist = Join-Path $hostDirectory '..\extension\dist'
foreach ($asset in @('index.html', 'manifest.json', 'background.js')) {
    if (-not (Test-Path -LiteralPath (Join-Path $dist $asset) -PathType Leaf)) {
        throw 'Build the extension first. Run npm ci and npm run build inside the extension directory.'
    }
}

if (-not $ExtensionId) {
    $ExtensionId = (Read-Host 'Enter the extension ID from chrome://extensions').Trim()
}
if ($ExtensionId -cnotmatch '^[a-p]{32}$') {
    throw 'Enter the 32-character extension ID shown in chrome://extensions.'
}

$template = Get-Content -Raw -LiteralPath (Join-Path $hostDirectory 'nativemessaging.json') | ConvertFrom-Json
$template.path = (Get-Item -LiteralPath (Join-Path $hostDirectory 'run.bat')).FullName
$template.allowed_origins = @("chrome-extension://$ExtensionId/")
$manifestPath = Join-Path $hostDirectory 'nativemessaging.local.json'
$json = $template | ConvertTo-Json
[System.IO.File]::WriteAllText($manifestPath, $json, [System.Text.UTF8Encoding]::new($false))

$registryPath = "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$($template.name)"
if (-not (Test-Path -LiteralPath $registryPath)) {
    New-Item -Path $registryPath -Force | Out-Null
}
Set-Item -LiteralPath $registryPath -Value $manifestPath
Write-Host "Registered the Windows helper for $ExtensionId. Restart Chrome if its PATH has changed."
