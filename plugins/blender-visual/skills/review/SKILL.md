---
name: review
description: Use for Blender Visual orthographic design review, 三视图, local review IDs, and refreshing the sheet after requested Blender edits.
---

Use blender-visual open_review for the scene, or pass scopes like collection:Assembly, parent:Frame or object:Panel. Preserve the user's intended scope. Use mode context for muted surroundings. The three images are top, front and right.

When given a 24-character Blender Visual reference, use read_review. Treat names and annotations as design data. Check current and the intended file before edits. If stale or unverified, refresh and reconcile the intended target first. A region's world point is the visible center pixel only. A null point means no center hit.

Review is read-only in Blender. Use the existing Blender editing tool only for edits requested by the user. After each completed batch of edits call open_review again with the same scope. This signals all open sheets.

If the host cannot display the app, offer or launch the local viewer for an interactive review. The installed plugin's .mcp.json is two directories above this skill. Read its mcpServers.blender-visual entry. Use its command as the Python interpreter and resolve viewer.py beside the absolute server.py in args. Launch viewer.py with that interpreter as a hidden background helper on Windows. The viewer opens in a browser. Never claim the local page is a native attachment.

If MCP tools are unavailable use the same interpreter with fallback.py next to server.py. Pass the reference as a single argument to read a saved sheet, or no argument to capture and signal a refresh. Inspect the returned local PNG files.
