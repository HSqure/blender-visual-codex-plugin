# Blender Visual for Codex

[简体中文](README.md) · **English** · [Windows ZIP (1.4.0)](https://github.com/HSqure/blender-visual-codex-plugin/releases/download/v1.4.0/blender-visual-codex-plugin-1.4.0-windows.zip) · [Release and checksums](https://github.com/HSqure/blender-visual-codex-plugin/releases/tag/v1.4.0)

## Introduction

Blender Visual displays top, front, right and isometric views of Blender and Plasticity models in Codex. Select a part, draw a box around the area you want to discuss and send the selection and your notes to Codex. The viewer reads the model without changing it.

## Release notes

| Version | Changes |
| --- | --- |
| [1.4.0](https://github.com/HSqure/blender-visual-codex-plugin/releases/tag/v1.4.0) | Engineering drawings open with a quick preview. Native vectors load one view at a time. Detail adjusts to each view’s zoom level (LOD). Compressed chunks avoid timeouts on large drawing transfers. |
| [1.3.0](https://github.com/HSqure/blender-visual-codex-plugin/releases/tag/v1.3.0) | Plasticity now displays reference meshes and the document’s folder tree. Solid views use warm and cool lighting, native edges and purple selection. Large meshes load in chunks. Retries keep the requested source, and retessellation alone no longer expires annotations. |
| [1.2.0](https://github.com/HSqure/blender-visual-codex-plugin/releases/tag/v1.2.0) | Added Plasticity support, engineering drawings, an isometric view, perspective mode and a resizable component list. Double-click a part to frame it in all four views. Codex can inspect models in the background and refresh an existing viewer. |

## Screenshots

### Blender

Select `01A · Split ankle cup` in the component list. The ankle cup turns orange in all four views. The Plasticity examples below use the same mechanical foot.

![Mechanical foot with the ankle cup selected in Blender](docs/review-en.png)

### Plasticity

This mechanical foot has 27 solids. Expand **Ankle carrier** in the sidebar and select `01A · Split ankle cup`. The cup turns purple in the isometric view. Zoom in to inspect the bevel and the edges along the inner wall.

![Selected ankle cup and component tree in the Plasticity isometric view](docs/plasticity-en.png)

Double-click a part in the list to frame it in all four views. The mouse wheel zooms only the view under the pointer.

![Four views of the mechanical foot and its six Plasticity folders](docs/plasticity-four-en.png)

### Engineering drawings

Switch to **Drawing** at the bottom right. The viewer uses the loaded geometry for a quick preview, shown here with hidden lines off. As each native drawing arrives, dimensions in millimeters replace the **Preview** label.

![Quick preview of the mechanical foot with hidden lines off](docs/plasticity-drawing-en.png)

Zoom in to reveal short edges and small holes in one view. The other views keep their current detail. Zooming reuses the vector data already received.

## Components

| Application | Plugin | Purpose |
| --- | --- | --- |
| Blender | [MCP for Blender](https://github.com/ahujasid/mcp-for-blender) | Provides local access to the scene |
| Plasticity | [PlasticityMCP](https://github.com/ozymandi/PlasticityMCP) | Reads solids, sheets and reference meshes and exports drawings |
| Codex | Blender Visual | Displays the model and sends selections and notes to Codex |

Set up the connection for the application you use. You can reuse an existing MCP for Blender connection. Editing a model through Codex requires separate modeling tools.

## 1. Connect your modeling application

### Blender

1. [Download the tested addon.py](https://raw.githubusercontent.com/ahujasid/mcp-for-blender/7bb410676253997ff174edc08a460f7e49baeeea/addon.py). If the browser displays source code, press `Ctrl+S` and save it as `addon.py`. Check for an unwanted `.txt` extension. You can also choose **Download raw file** on the [upstream file page](https://github.com/ahujasid/mcp-for-blender/blob/7bb410676253997ff174edc08a460f7e49baeeea/addon.py).
2. In Blender, open **Edit → Preferences → Add-ons**. Open the drop-down menu at the top right and choose **Install from Disk**. Select `addon.py`, search for **MCP for Blender** and enable it.
3. Open a project or try the default cube. Press `N` in the 3D viewport to open the sidebar. In **MCP for Blender**, click **Connect to MCP server** if it says **Not connected**. Look for **Connected on 127.0.0.1:9876**. Leave Blender running.

Keep the script port on localhost. The third-party Blender add-on is distributed separately under its own license.

### Plasticity

Follow the [PlasticityMCP build instructions](https://github.com/ozymandi/PlasticityMCP). In the Codex configuration file `config.toml`, set `command` under `[mcp_servers.plasticity]` to the Node.js executable. Set `args` to an array containing the absolute path to the compiled `mcp-server/dist/index.js` followed by `--catalog=full`.

Start Plasticity with `native_launch` and check the connection with `native_connect`. Keep the project open while using the viewer.

## 2. Install the Codex plugin on Windows

Install [Codex CLI](https://developers.openai.com/codex/cli/), [uv](https://docs.astral.sh/uv/getting-started/installation/) and Python 3.11+. Building from source also requires Node.js 22 and npm.

Extract the [Windows package](https://github.com/HSqure/blender-visual-codex-plugin/releases/download/v1.4.0/blender-visual-codex-plugin-1.4.0-windows.zip). To build from source instead, clone this repository or extract the [source archive](https://github.com/HSqure/blender-visual-codex-plugin/archive/refs/heads/main.zip). Open PowerShell in the folder containing `install.ps1` and run the following commands.

```powershell
.\install.ps1
codex mcp list
```

The installer downloads the required dependencies. Restart Codex once the list includes `blender-visual`.

The installer registers the local marketplace `blender-visual-local` and stores absolute paths. Uninstall before moving the folder. The viewer follows the browser language by default. Use **中文 / EN** in the top bar to switch.

## 3. Run your first review

1. Select **Blender Visual** in a new Codex chat and ask “Open the four views for Blender” or “Open the four views for Plasticity.” If the interactive panel doesn't appear, double-click `review.cmd` to open the local viewer and choose the source at the top left. Close its terminal to stop the server.
2. Select a part in a viewport or the scene tree. Move the pointer over the front view and press `F` to frame it. Use **Box** to outline a region or **Pin** to mark a point. Write a note next to the numbered annotation.
3. Choose **Attach to chat**. If you see **Copy reference**, paste the reference into Codex on the same machine and add your question.

> Look at box 1. If we increase the fillet radius around the ankle cup rim, where should we check clearance?

![Box 1 marks the ankle cup rim for a larger fillet](docs/note-en.png)

4. After editing the model, click **Refresh** or ask Codex to update the views. When the scene changes, previous notes remain in the history as expired entries. Mark the new location before referring to it again.

## Controls

| Action | How |
| --- | --- |
| Select | Click or drag a box. Shift adds and Ctrl subtracts in the viewport. |
| Inspect | Double-click a part in the list to frame it independently in all four views. Press F or numpad period to frame it only in the view under the pointer. |
| Navigate | Scroll to zoom around the pointer, right-drag to pan. Click the percentage to reset or maximize a view with the corner button. |
| Visibility | Eye icons affect only the viewer. Isolate Selected hides surrounding parts. Highlight Selected dims them. All resets the scope. |
| Component list | Drag the divider to resize the list. Solids follow Plasticity folders. Imported meshes appear in a viewer-only `Reference Mesh` folder. The document hierarchy stays unchanged. |
| Projection | Switch between orthographic and perspective at the bottom right. Use orthographic projection for boxes and pins. |
| Drawing | In Plasticity, switch to the engineering drawing at the bottom right. Hidden lines can be toggled separately. |
| Refresh | The viewer keeps the review scope, selection, visibility and framing of each view. |

## MCP tools

- `open_review` opens the interactive viewer on request.
- `inspect_review` returns scene information and four orthographic images without opening a window or taking focus.
- `refresh_review` signals open viewers after a batch of edits. Each viewer updates its own scope. The signal itself requires no geometry capture.
- `read_review(reference)` retrieves saved views, detail images, numbered notes and associated objects. Use the world coordinates at the center of a mark only when `current=true`. A point over empty space has no coordinates.

For Blender, combine `collection:Assembly`, `object:Panel` and `parent:Frame` in `scopes` to include objects from any of those groups. Use `mode="context"` to dim surrounding parts. For Plasticity, pass `source="plasticity"` and optionally specify `body_ids=[1, 2]` when opening or inspecting a model.

Without MCP Apps, run `.venv\Scripts\python.exe fallback.py` to get the image paths. Append a 24-character review ID to read a saved review.

## Implementation and limitations

Blender Visual runs fixed capture scripts through the Blender add-on. Three.js uses WebGL 2 and loads evaluated geometry on demand. Image preview is available without WebGL. The initial capture traverses the scene. Very large meshes are loaded whole. Some instance types are unsupported.

Tested with Plasticity 26.1.3. Solid mode displays solids, sheets and reference meshes in millimeters. The viewer reads normals, edges and reference meshes through PlasticityMCP’s `dist/native/core.js`. Solids and sheets can fall back to STL when native surface data is unavailable. Some edges may be missing in that case. Reference meshes require the native interface. Engineering drawings support solids only. Solid snapshots require OpenGL 3.3.

Visible pages check for refresh signals every three seconds. Plasticity also checks operation history and body information. Refresh manually if an edit leaves both unchanged. The last successful view stays visible during a connection outage.

Saved views and annotation hits use 768 × 768 snapshots regardless of viewport resolution. Isolate small parts before marking them.

## Local data

Files, object names, images and notes can appear in review data. References are local to the user and port. Saving a new reference clears JSON records over seven days old in `~/.cache/blender-visual/9876/`. MCP calls and attachments share review data with the host. Keep the tokenized viewer URL private.
## Uninstall

```powershell
codex plugin remove blender-visual@blender-visual-local
codex plugin marketplace remove blender-visual-local
```

## License

Blender Visual is an independent project unaffiliated with the Blender Foundation, OpenAI or MCP for Blender.

[MIT license](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md) · [Tests](TESTING.md)
