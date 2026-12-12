"""Only for a fresh, isolated GUI process launched with --factory-startup."""

import os
import runpy
import sys
import time
from pathlib import Path

import bpy

if "--factory-startup" not in sys.argv or not os.getenv("VISUAL_TEST_DIR"):
    raise RuntimeError("Fixture requires isolated startup")

root = Path(os.environ["VISUAL_TEST_DIR"])
addon = runpy.run_path(os.environ["VISUAL_ADDON"])
addon["register"]()
bpy.context.scene.blendermcp_auto_start_server = False
bridge = addon["BlenderMCPServer"](host="127.0.0.1", port=int(os.environ["BLENDER_PORT"]))
cube = bpy.data.objects["Cube"]
cube.scale = (2, 1, 0.5)
bpy.ops.object.empty_add()
parent = bpy.context.object
parent.name = "Fixture"
cube.parent = parent
bpy.ops.mesh.primitive_cube_add(size=0.75, location=(3, 0, 0))
bpy.context.object.name = "Side"
bpy.ops.wm.save_as_mainfile(filepath=str(root / "sample.blend"))
bridge.start()
deadline = time.monotonic() + 480


def finish():
    if (root / "done").exists() or time.monotonic() > deadline:
        bridge.stop()
        bpy.ops.wm.quit_blender()
        return None
    return 0.5


bpy.app.timers.register(finish)
