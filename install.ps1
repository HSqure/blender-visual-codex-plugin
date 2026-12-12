$ErrorActionPreference='Stop'
Push-Location $PSScriptRoot
try {
    if (!(Test-Path -LiteralPath .\dist\geometry.js) -or (Test-Path -LiteralPath .\.git)) {
        & npm.cmd ci --no-audit --no-fund
        if ($LASTEXITCODE) { throw "npm ci failed" }
        & npm.cmd run build
        if ($LASTEXITCODE) { throw "UI bundle failed" }
    }
    & uv sync --frozen
    if ($LASTEXITCODE) { throw "uv sync failed" }
    $server = @{
        command=(Resolve-Path .venv\Scripts\python.exe).Path
        args=@((Resolve-Path .\server.py).Path)
        env=@{PYTHONUTF8='1'}
        startup_timeout_sec=25
        tool_timeout_sec=90
    }
    $config = @{mcpServers=@{'blender-visual'=$server}} | ConvertTo-Json -Depth 6
    [IO.File]::WriteAllText("$PSScriptRoot\plugins\blender-visual\.mcp.json",$config)
    & codex plugin marketplace add $PSScriptRoot
    if ($LASTEXITCODE) { throw "Marketplace registration failed" }
    & codex plugin add blender-visual@blender-visual-local
    if ($LASTEXITCODE) { throw "Plugin installation failed" }
} finally { Pop-Location }
