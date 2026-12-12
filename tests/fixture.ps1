param(
    [Parameter(Mandatory)][string]$Blender,
    [Parameter(Mandatory)][string]$Addon,
    [int]$Port=19876
)
$ErrorActionPreference = 'Stop'
if ($Port -eq 9876 -or (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)) {
    throw "Select an unused test port other than 9876"
}
$root = Split-Path $PSScriptRoot
$dir = (New-Item -ItemType Directory -Path "$root\output\fixture-$([guid]::NewGuid())" -Force).FullName
$env:VISUAL_TEST_DIR=$dir
$env:VISUAL_ADDON=(Resolve-Path -LiteralPath $Addon).Path
$env:BLENDER_PORT="$Port"
$env:BLENDER_USER_CONFIG="$dir\config"
$env:LIVE_BLENDER="1"
$env:PYTHONUTF8="1"
$fixture = Join-Path $PSScriptRoot "fixture_blender.py"
$process = Start-Process -WindowStyle Hidden -FilePath $Blender -ArgumentList '--factory-startup','--python-exit-code','1','--python',("`"$fixture`"") -RedirectStandardOutput "$dir\out.log" -RedirectStandardError "$dir\err.log" -PassThru
$env:VISUAL_TEST_PID = "$($process.Id)"
Write-Output "Fixture $dir, PID $env:VISUAL_TEST_PID"
try {
    for ($i=0; $i -lt 30; $i++){
        if ($process.HasExited) {Get-Content "$dir\*.log" -Tail 20; throw "Blender exited"}
        if (Get-NetTCPConnection -State Listen -LocalPort $Port -OwningProcess $process.Id -ErrorAction SilentlyContinue) {break}
        Start-Sleep -Milliseconds 500
    }
    if ($i -eq 30) {throw "Fixture startup timed out"}
    Push-Location $root
    try {
        & "$root\.venv\Scripts\python.exe" -m unittest discover -s tests -v
        if ($LASTEXITCODE) {throw "Tests failed"}
    } finally {Pop-Location}
} finally {
    New-Item -ItemType File -Path "$dir\done" | Out-Null
    if (!$process.WaitForExit(12000)) {Write-Warning "Fixture still closing, PID $env:VISUAL_TEST_PID"}
}
