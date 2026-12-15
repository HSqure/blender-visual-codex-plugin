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

After installing the plugin, run `.venv\Scripts\python.exe tests/probe_codex.py --capture` with a running Blender scene to check tool discovery, MCP Apps resource loading and the four returned images. Use `--plasticity` for CAD. Both probes use `inspect_review`.

## v1.0.0

Validated on Windows with Blender 5.2.5 LTS (OpenGL), MCP for Blender add-on 2.5.2, Python 3.12 and Node.js 22. All 16 isolated tests passed. They cover orthographic dimensions, visibility, object IDs, mesh fingerprints, stale references, scene state and MCP stdio. The browser supports independent zoom and local visibility. Native UI availability and composer attachment depend on the host.

## 1.2 lifecycle and Plasticity

With Chrome and Codex CLI installed, run the isolated fixture after enabling the optional lifecycle test. Install Playwright into the ignored test directory. To include CAD, set `LIVE_PLASTICITY` only when a compatible Plasticity window with a visible Solid is available through native MCP.

```powershell
uv pip install --target output/lifecycle-deps playwright
$env:PYTHONPATH = "$PWD\output\lifecycle-deps"
$env:VISUAL_LIFECYCLE = '1'
$env:LIVE_PLASTICITY = '1'
powershell -NoProfile -File tests/fixture.ps1 -Blender "C:\path\blender.exe" -Addon "C:\path\addon.py"
```

The lifecycle test uses an ephemeral Codex app-server thread and a process-local MCP configuration pointed at the fixture. It calls open_review once, then uses inspect_review and refresh_review for ten geometry edits. A single monitored browser fallback checks page identity and count, focus, all four renderers, framing, hiding, collapsed branches, annotations and an injected capture failure. This does not observe the desktop shell's native pane count or OS foreground focus. Check those separately in Codex Desktop. The CAD test covers both MCP stdio and direct mesh, SVG and review round trips without editing the document.

## Plasticity viewer regression checks

Set `$env:VISUAL_APP_TEST = '1'` alongside the Playwright path above to run the embedded viewer tests. Use a separate fixture port when another session is reviewing a model so the test uses its own refresh signal and saved references.

| Check | Expected result |
| --- | --- |
| Open a large assembly in the embedded viewer | The initial result contains the sheet. Geometry arrives in chunks, including normals and edge indices. The viewer reuses the captured meshes. |
| Switch sources during startup or retry a failed connection | A late response cannot replace the requested source. Refresh retries that source. |
| Capture an unchanged model twice | A different triangle order or diagonal does not invalidate a note. A geometry edit expires the previous coordinates. |
| Inspect a rounded part in solid mode | Curved surfaces shade smoothly. Native edge lines follow face boundaries and holes. The STL fallback has no native face boundaries. |
| Expand a folder and pick a part | Plasticity highlights the part and row in purple. Native folders follow the document. Imported references remain in one viewer-only Reference Mesh folder. |
| Switch back to Blender | The compact rows and orange selection return. |

## Large Plasticity drawings

Run `tests.test_linework` to check bounded replies, duplicate requests, retries and eviction.
The opt-in `AppFrame` tests also delay a drawing response, switch away, inject a failure
and verify that a late reply cannot overwrite the next successful drawing.

For a live check, wait for the assembly to load, then switch to Drawing. Time the first
four WebGL previews separately from the native SVGs. Change zoom in one pane and
toggle hidden lines before refinement finishes. Verify that the preview label gives
way to dimensions, the framing survives, and revisiting the same drawing requires
no new export. Use the native view for dimensional checks. The preview approximates
silhouettes and visibility at viewport resolution.

On a dense assembly, zoom one drawing pane while hidden lines are enabled. Short
features should fade in locally without another `plasticity_capture` call. Other
panes must keep their detail and zoom. Turning hidden lines off must override
detail changes at every scale. The full native paths stay available in the
viewer even when a stroke is smaller than the display threshold.
