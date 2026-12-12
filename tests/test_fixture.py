"""Mutation gated by PID, an isolated fixture file and a non-default port."""

import base64
import os
import unittest
import zlib
from pathlib import Path

from context import Sheet, export, load_review
from review import PORT, capture, command


@unittest.skipUnless(os.getenv("VISUAL_TEST_PID"), "Isolated test only")
class Fixture(unittest.TestCase):
    def test_geometry_edit(self):
        self.assertNotEqual(PORT, 9876)
        data = capture(["parent:Fixture"])
        path = Path(os.environ["VISUAL_TEST_DIR"]) / "sample.blend"
        pid = int(os.environ["VISUAL_TEST_PID"])
        self.assertEqual(data["process"], pid)
        self.assertEqual(Path(data["file"]), path)
        self.assertEqual(len(data["chosen"]), 1)
        w, h = [round(768 * i / data["span"]) for i in [4, 2]]
        for view, dims in [("top", (w, h)), ("front", (w, h / 2)), ("right", (h, h / 2))]:
            overlay = zlib.decompress(base64.b64decode(data["overlays"][view]))
            self.assertEqual(overlay[384 * 768 + 384], 0, "Unexpected triangulation diagonal")
            left, top, right, bottom = data["views"][view]["ids"].getbbox()
            self.assertAlmostEqual(right - left, dims[0], delta=1)
            self.assertAlmostEqual(bottom - top, dims[1], delta=1)
        gray = capture(data["scopes"], "context")
        self.assertEqual(gray["views"]["front"]["ids"].getextrema(), (0, 2))
        sheet = Sheet(version=data["version"], scopes=data["scopes"])
        ref = export(sheet)["reference"]
        command(f"""import os
if os.getpid()!= {pid} or bpy.data.filepath != {str(path)!r}:
    raise RuntimeError('Unexpected Blender instance')
bpy.data.objects['Cube'].scale.z=1.25
bpy.context.view_layer.update()""")
        self.assertFalse(load_review(ref)["current"])
        with self.assertRaisesRegex(ValueError, "过期"):
            export(sheet)
