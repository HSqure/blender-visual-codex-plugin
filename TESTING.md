# Release verification

On Windows, run these commands from the source checkout.

```powershell
uv sync --frozen
npm ci
npm run build
.venv\Scripts\python.exe -m unittest discover -s tests -v
```

The default run skips live tests. To exercise the full suite on an isolated Blender GUI instance, supply the paths to the Blender executable and the separately obtained upstream add-on.

```powershell
powershell -NoProfile -File tests/fixture.ps1 -Blender "C:\path\blender.exe" -Addon "C:\path\addon.py"
```

The fixture starts with factory settings, uses port 19876 and writes a test scene in output. The geometry edit test checks the process ID, port and project path before changing the fixture. Leave the default Blender port available for your regular session.

After installing the plugin, run `.venv\Scripts\python.exe tests/probe_codex.py --capture` with a running Blender scene to check tool discovery, MCP Apps resource loading and the three returned images.

## v1.0.0

Validated on Windows with Blender 5.2.5 LTS (OpenGL), MCP for Blender add-on 2.5.2, Python 3.12 and Node.js 22. All 16 isolated tests passed. They cover orthographic dimensions, visibility, object IDs, mesh fingerprints, stale references, scene state and MCP stdio. The browser supports independent zoom and local visibility. Native UI availability and composer attachment depend on the host.
