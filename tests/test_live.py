"""Opt-in integration tests on the active Blender scene. No scene edits."""

import base64
import json
import os
import unittest
import zlib

from review import capture, command

STATE = """
import json
ctx = bpy.context
s = ctx.scene
print(json.dumps([bpy.data.filepath, bpy.data.is_dirty, ctx.mode, s.frame_current,
    s.camera.name if s.camera else None, ctx.active_object.name if ctx.active_object else None,
    [tuple(o.name for o in seq) for seq in (ctx.selected_objects, ctx.visible_objects)],
    [(o.name, o.hide_get(), o.hide_viewport, tuple(map(tuple,o.matrix_world))) for o in ctx.view_layer.objects],
    [(a.spaces.active.region_3d.view_perspective, tuple(map(tuple,a.spaces.active.region_3d.view_matrix)))
        for a in ctx.screen.areas if a.type == 'VIEW_3D']]))
"""


@unittest.skipUnless(os.getenv("LIVE_BLENDER"), "Requires a running Blender with visible geometry")
class Live(unittest.TestCase):
    def test_mesh_detail_belongs_to_snapshot(self):
        from review import mesh_detail

        data = capture()
        obj = data["objects"][0]
        item = {"name": obj["name"], "key": obj["key"]}
        detail = mesh_detail([item])[0]
        self.assertEqual(detail["key"], obj["key"])
        for key in ("position", "faces", "edges"):
            self.assertGreater(len(zlib.decompress(base64.b64decode(detail[key]))), 0)
        with self.assertRaisesRegex(RuntimeError, "过期"):
            mesh_detail([{**item, "key": "old"}])

    def test_eye_filters_without_reframing_or_editing_scene(self):
        before = command(STATE)
        full = capture()
        first = full["objects"][0]["name"]
        hidden = capture(["hide:" + first])
        self.assertEqual(hidden["center"], full["center"])
        self.assertEqual(hidden["span"], full["span"])
        self.assertNotIn(1, hidden["chosen"])
        for view in hidden["views"].values():
            self.assertNotIn(1, view["ids"].get_flattened_data())
        blank = capture(["hide:" + obj["name"] for obj in full["objects"]])
        self.assertEqual(blank["chosen"], [])
        self.assertEqual(command(STATE), before)

    def test_outliner_matches_scene(self):
        data = capture()
        rows = {}

        def walk(node):
            if node["kind"] not in ("scene", "collection"):
                rows[node["name"]] = node
            for child in node.get("children", []):
                walk(child)

        walk(data["tree"])
        expected = json.loads(
            command("""
import json
print(json.dumps({o.name: o.visible_get() for o in bpy.context.scene.objects}))
""")
        )
        self.assertEqual({name: row["visible"] for name, row in rows.items()}, expected)
        for i, obj in enumerate(data["objects"], 1):
            self.assertEqual(rows[obj["name"]]["id"], i)
        self.assertTrue(all(not row.get("id") for row in rows.values() if not row["visible"]))

    def test_capture_preserves_state(self):
        before = json.loads(command(STATE))
        data = capture()
        self.assertEqual(data["version"], capture()["version"])
        self.assertEqual(list(data["views"]), ["top", "front", "right", "isometric"])
        first = data["objects"][0]["name"]
        scoped = capture(["object:" + first])
        self.assertEqual(scoped["chosen"], [1])
        for frame in scoped["views"].values():
            self.assertEqual(frame["ids"].getextrema(), (0, 1))
        for overlay in scoped["overlays"].values():
            pixels = zlib.decompress(base64.b64decode(overlay))
            self.assertEqual(len(pixels), scoped["size"] ** 2)
            self.assertIn(2, pixels)
            self.assertNotIn(3, pixels)
        with self.assertRaisesRegex(RuntimeError, "missing_test_item"):
            capture(["object:missing_test_item"])
        self.assertEqual(before, json.loads(command(STATE)))
