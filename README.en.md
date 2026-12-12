# Blender Visual for Codex

[简体中文](README.md) · **English** · [Download the Windows ZIP](https://github.com/HSqure/blender-visual-codex-plugin/releases/download/v1.1.0/blender-visual-codex-plugin-1.1.0-windows.zip) · [Release and checksums](https://github.com/HSqure/blender-visual-codex-plugin/releases/tag/v1.1.0)

Open a scene in Blender, mark a detail in an orthographic view, and ask Codex about the exact part you selected. Reviewing and annotating leave your Blender project unchanged.

![Live Blender scene with one bracket highlighted in all views and the front view zoomed to 448%](docs/review-en.png)

*Captured in the local viewer on Windows with Blender 5.2.5. Highlight Selected shows `CP.Ear-1` in all three views. Only the front view is zoomed in.*

## How the two plugins work together

| Where | Install | Role |
| --- | --- | --- |
| Blender | [MCP for Blender](https://github.com/ahujasid/mcp-for-blender) · [addon.py](https://raw.githubusercontent.com/ahujasid/mcp-for-blender/7bb410676253997ff174edc08a460f7e49baeeea/addon.py) | Makes the running scene available on localhost |
| Codex | [Blender Visual for Codex](https://github.com/HSqure/blender-visual-codex-plugin/releases/download/v1.1.0/blender-visual-codex-plugin-1.1.0-windows.zip) | Renders three views and shares selections and annotations with Codex |

These two components cover read-only review. If MCP for Blender is already connected, skip to step 2. To let Codex edit a model, separately configure an editing tool using the [upstream setup guide](https://github.com/ahujasid/mcp-for-blender#quickstart). Ask Codex to explain proposed changes before authorizing edits.

## 1. Connect Blender

1. [Download the tested addon.py](https://raw.githubusercontent.com/ahujasid/mcp-for-blender/7bb410676253997ff174edc08a460f7e49baeeea/addon.py). If the browser displays source code, press `Ctrl+S` and save it as `addon.py`. Check for an unwanted `.txt` extension. You can also choose **Download raw file** on the [upstream file page](https://github.com/ahujasid/mcp-for-blender/blob/7bb410676253997ff174edc08a460f7e49baeeea/addon.py).
2. In Blender, open **Edit → Preferences → Add-ons**. Open the drop-down menu at the top right and choose **Install from Disk**. Select `addon.py`, search for **MCP for Blender** and enable it.
3. Open a project or try the default cube. Press `N` in the 3D viewport to open the sidebar. In **MCP for Blender**, click **Connect to MCP server** if it says **Not connected**. Look for **Connected on 127.0.0.1:9876**. Leave Blender running.

Keep the script port on localhost. The third-party Blender add-on is distributed separately under its own license.

## 2. Install the Codex plugin on Windows

Install [Codex CLI](https://developers.openai.com/codex/cli/), [uv](https://docs.astral.sh/uv/getting-started/installation/) and Python 3.11+. Extract the [prebuilt ZIP](https://github.com/HSqure/blender-visual-codex-plugin/releases/download/v1.1.0/blender-visual-codex-plugin-1.1.0-windows.zip) to a permanent folder. Open PowerShell in the folder containing `install.ps1` and run

```powershell
.\install.ps1
codex mcp list
```

The first install downloads dependencies. Once `blender-visual` appears, restart Codex. The prebuilt ZIP includes the Three.js renderer. Git checkouts and GitHub source archives also require Node.js 22 and npm.

The installer registers the local marketplace `blender-visual-local` and stores absolute paths. Uninstall before moving the folder. The viewer follows the browser language by default. Use **中文 / EN** in the top bar to switch.

## 3. Run your first review

1. Select **Blender Visual** in a new Codex chat and ask “Open the Blender orthographic views.” If the interactive panel doesn't appear, double-click `review.cmd` to open the local viewer. Close its terminal to stop the server.
2. Select a part in a viewport or the scene tree. Move the pointer over the front view and press `F` to frame it. Use **Box** to outline a region or **Pin** to mark a point. Write a note next to the numbered annotation.
3. Choose **Attach to chat**. If you see **Copy reference**, paste the reference into Codex on the same machine and add your question.

> Read this review and identify the part in box 1. How could we increase the top clearance without moving the pin? Give me a plan first.

![Box 1 marks the top clearance and the note describes the design constraint](docs/note-en.png)

4. After making changes in Blender, click **Refresh** or ask Codex to refresh the views. Mark the new snapshot again if the scene version changed.

## Controls

| Action | How |
| --- | --- |
| Select | Click or drag a box. Shift adds and Ctrl subtracts in the viewport. |
| Inspect | Search the tree, select a part and press F or numpad period over a view. |
| Navigate | Scroll to zoom around the pointer, right-drag to pan. Click the percentage to reset or maximize a view with the corner button. |
| Visibility | Eye icons affect only the viewer. Isolate Selected hides surrounding parts. Highlight Selected dims them. All resets the scope. |

## MCP and limits

- `open_review(scopes=[], mode="isolate")` reads visible geometry. Combine scopes such as `collection:Assembly`, `parent:Frame` or `object:Panel`. Use `context` for muted surroundings.
- `read_review(reference)` retrieves numbered images, objects and center-pixel world coordinates. Check `current=true` before using a point. Empty space has no hit. Without MCP Apps, run `.venv\Scripts\python.exe fallback.py` with an optional 24-character review ID.
- Three.js uses WebGL 2 and loads evaluated geometry on demand. Image preview is available without WebGL. The initial capture traverses the scene. Very large meshes are loaded whole. Some instance types are unsupported.
- Saved views and annotation hits use 768 × 768 snapshots. Isolate tiny parts before annotating.
- Files, object names, images and notes can appear in review data. References are local to the user and port. Saving a new reference clears JSON records over seven days old in `~/.cache/blender-visual/9876/`. MCP calls and attachments share review data with the host. Keep the tokenized viewer URL private.
- Independent project, unaffiliated with Blender Foundation, OpenAI or MCP for Blender. [MIT](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md) · [Tests](TESTING.md)

## Uninstall

```powershell
codex plugin remove blender-visual@blender-visual-local
codex plugin marketplace remove blender-visual-local
```
