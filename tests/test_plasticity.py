import os
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

from plasticity import VIEWS, snapshot

STATUS = {"connected": True, "undoDepth": 1, "window": {"targetId": "window", "title": "CAD"}}
BODIES = {
    "bodies": [
        {"id": 3, "type": "Solid"},
        {"id": 7, "type": "Wire"},
        {"id": 8, "type": "Solid", "visible": False},
    ]
}


class Drawing(unittest.IsolatedAsyncioTestCase):
    def test_native_surface_preserves_normals_and_only_draws_cad_edges(self):
        import numpy as np

        from cad_mesh import native_surface

        points = np.array([[0, 0, 0], [2, 0, 0], [2, 2, 0], [0, 2, 0]], dtype="f")
        normals = np.tile(np.array([0, 0, 1], dtype="f"), (4, 1))
        faces = np.array([[0, 1, 2], [0, 2, 3]], dtype="<u4")
        lines = points[[0, 1, 1, 2, 2, 3, 3, 0]]
        part, smooth = native_surface(points, normals, faces, lines)
        meta, local, indices, edges = part
        np.testing.assert_array_equal(local[edges.ravel()] + meta["origin"], lines)
        np.testing.assert_array_equal(smooth[indices], normals[faces])
        self.assertEqual(meta["extent"], [2, 2, 0])
        with self.assertRaises(ValueError):
            native_surface(points, normals, faces + 1, lines)

    async def test_reference_scope_does_not_select_body_with_same_id(self):
        ref = {
            "id": 3,
            "name": "Leg.obj",
            "visible": False,
            "triangles": 1,
            "sourcePath": "private",
        }
        call = AsyncMock(side_effect=[STATUS, BODIES, {"meshes": [ref]}, {"groups": []}, STATUS])
        with patch("plasticity.solid_sheet", new_callable=AsyncMock) as build:
            result = await snapshot(call, [], "", "model", ["object:#R3 · Leg.obj"])
        data = build.await_args.args[1]
        self.assertEqual(data["ids"], ["R3"])
        self.assertNotIn("sourcePath", data["bodies"][-1])
        check = AsyncMock(
            side_effect=[STATUS, BODIES, {"meshes": [dict(ref, visible=True)]}, {"groups": []}]
        )
        self.assertNotEqual(
            result["revision"], (await snapshot(check, [], "", "check"))["revision"]
        )

    def test_single_virtual_reference_group_only_when_needed(self):
        from cad_mesh import component_tree

        nodes = [{"identity": key} for key in ["3", "R0", "R3"]]
        solid, refs = component_tree(nodes)
        self.assertEqual(solid, nodes[0])
        self.assertEqual(refs["name"], "Reference Mesh")
        self.assertEqual(refs["kind"], "collection")
        self.assertEqual(refs["children"], nodes[1:])
        self.assertEqual(component_tree(nodes[:1]), nodes[:1])

    def test_native_folders_keep_order_and_references_stay_separate(self):
        from cad_mesh import component_tree

        nodes = [{"identity": key} for key in ["3", "5", "R3"]]
        groups = [
            {"id": 0, "groupIds": [2, 1]},
            {"id": 1, "name": "Heel", "bodyIds": [5]},
            {"id": 2, "name": "Foot", "groupIds": [3]},
            {"id": 3, "name": "Toe", "bodyIds": [3], "referenceMeshIds": [3]},
        ]
        foot, heel, refs = component_tree(nodes, groups)
        self.assertEqual(foot["children"][0]["children"], [nodes[0]])
        self.assertEqual(heel["children"], [nodes[1]])
        self.assertEqual(refs["children"], [nodes[2]])

    async def test_reference_mesh_uses_window_geometry_and_viewer_visibility(self):
        import numpy as np

        from cad_mesh import solid_sheet

        data = {
            "windowId": "window",
            "title": "CAD",
            "ids": ["R0"],
            "bodies": [{"id": "R0", "type": "Reference", "name": "Cover"}],
        }
        triangles = np.array([[[0, 0, 0], [2, 0, 0], [0, 4, 0]]], dtype="<f4")
        read = AsyncMock(side_effect=lambda *_: {"R0": triangles})
        native = AsyncMock()
        with patch("cad_mesh.rasterize", return_value=({}, {})):
            shown = await solid_sheet(native, data, [], "isolate", read)
            hidden = await solid_sheet(native, data, ["hide:#R0 · Cover"], "isolate", read)
        native.assert_not_called()
        self.assertEqual(shown["objects"][0]["origin"], [1, 2, 0])
        self.assertEqual(shown["drawn"], [1])
        self.assertEqual(hidden["drawn"], [])
        self.assertEqual(shown["tree"], hidden["tree"])
        self.assertFalse(shown["drawingBoxes"])

    async def test_review_tracks_native_edits_not_stl_diagonals(self):
        import numpy as np

        from cad_mesh import solid_sheet, triangle_mesh

        data = {
            "windowId": "window",
            "title": "CAD",
            "ids": [3],
            "bodies": [{"id": 3, "type": "Solid"}],
            "history": [1, 0],
        }
        pts = np.array([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], dtype="<f4")

        async def build(indices):
            part = triangle_mesh(pts[indices])
            with (
                patch("cad_mesh.mesh", return_value=part),
                patch("cad_mesh.rasterize", return_value=({}, {})),
            ):
                return await solid_sheet(AsyncMock(), data, [], "isolate", AsyncMock())

        first = await build([[0, 1, 2], [2, 3, 0]])
        self.assertEqual(first["drawingBoxes"]["top"], [-0.5, -0.5, 1, 1])
        alternate = [[1, 2, 3], [3, 0, 1]]
        second = await build(alternate)
        self.assertNotEqual(first["meshes"].keys(), second["meshes"].keys())
        self.assertEqual(first["version"], second["version"])
        data["history"] = [2, 0]
        self.assertNotEqual(first["version"], (await build(alternate))["version"])
        data["history"] = [1, 0]
        pts[0, 0] = 0.25
        self.assertNotEqual(first["version"], (await build(alternate))["version"])

    async def asyncSetUp(self):
        async def respond(tool, **args):
            if tool == "native_status":
                return STATUS
            if tool == "list_bodies":
                return BODIES
            self.assertEqual(tool, "export_drawing")
            self.assertEqual(args["ids"], [3])
            groups = "".join(
                f'<g id="view-{v}" transform="translate({i * 20} 0)"><path class="visible" d="M5 5 L15 15"/><polyline class="visible" points="5 5 15 15"/><ellipse class="hidden" cx="10" cy="10" rx="1" ry="2"/></g>'
                for i, v in enumerate(VIEWS)
            )
            Path(args["path"]).write_text(f'<svg xmlns="http://www.w3.org/2000/svg">{groups}</svg>')
            return {
                "heightMm": 20,
                "widthMm": 80,
                "views": [{"view": v, "sizeMm": [10, 10]} for v in VIEWS],
            }

        self.call = AsyncMock(side_effect=respond)

    async def test_four_projections_and_hidden_layers(self):
        result = await snapshot(self.call, [], "")
        self.assertEqual(list(result["views"]), list(VIEWS))
        self.assertTrue(
            all(
                "<ellipse" in v["hidden"] and "<path" in v["visible"]
                for v in result["views"].values()
            )
        )

    async def test_stale_preview_never_exports_another_window(self):
        result = await snapshot(self.call, [3], "", expected_scene="previous document")
        self.assertTrue(result["busy"])
        self.assertNotIn("export_drawing", [c.args[0] for c in self.call.await_args_list])

    async def test_polylines_become_separate_subpaths_without_joining_gaps(self):
        result = await snapshot(self.call, [], "")
        self.assertIn('d="M5 5 L15 15 M5 5 15 15"', result["views"]["front"]["visible"])

    def test_drawing_detail_measures_entire_features_not_tessellation_steps(self):
        from plasticity import feature_span

        self.assertEqual(feature_span("polyline", {"points": "0,0 0,1 0,2 0,3 0,0"}), 3)
        self.assertEqual(feature_span("ellipse", {"rx": "1", "ry": "5"}), 10)
        self.assertEqual(feature_span("path", {"d": "M 0 1 A 5 5 0 1 0 0 0"}), 10)
        self.assertAlmostEqual(feature_span("path", {"d": "M 0 1 A 5 5 0 0 0 0 0"}), 1)
        self.assertEqual(feature_span("path", {"d": "M 0 0 Q 4 10 8 0"}), 10)

    async def test_no_repeat_export_while_idle(self):
        first = await snapshot(self.call, [], "")
        self.call.reset_mock()
        second = await snapshot(self.call, [], first["revision"])
        self.assertNotIn("views", second)
        self.assertNotIn("export_drawing", [c.args[0] for c in self.call.await_args_list])

    async def test_missing_filter_never_falls_back_to_entire_scene(self):
        with self.assertRaises(ValueError):
            await snapshot(self.call, [7], "")

    async def test_empty_document(self):
        self.call.side_effect = [STATUS, {"bodies": []}]
        result = await snapshot(self.call, [], "")
        self.assertEqual(result["views"], {})

    async def test_history_change_refreshes_even_with_same_bounds(self):
        first = await snapshot(self.call, [], "")
        with patch.dict(STATUS, undoDepth=2):
            changed = await snapshot(self.call, [], first["revision"])
        self.assertIn("views", changed)

    async def test_mid_export_edit_discards_torn_drawing(self):
        original = self.call.side_effect
        statuses = iter([STATUS, dict(STATUS, undoDepth=7)])

        async def change(tool, **args):
            return next(statuses) if tool == "native_status" else await original(tool, **args)

        self.call.side_effect = change
        self.assertEqual(
            await snapshot(self.call, [], "before"), {"busy": True, "revision": "before"}
        )

    async def test_busy_preserves_last_frame(self):
        self.call.side_effect = None
        self.call.return_value = {"busy": True, "connected": True}
        self.assertTrue((await snapshot(self.call, [], ""))["busy"])


@unittest.skipUnless(
    os.getenv("LIVE_PLASTICITY"), "Needs a connected native Plasticity window with a visible Solid"
)
class LivePlasticity(unittest.TestCase):
    def test_projection_and_reference(self):
        from context import Mark, Sheet, export, load_review
        from plasticity import bridge
        from server import inspect_review, refresh_review

        data = bridge.capture(kind="model")
        sheet = data["sheet"]
        self.assertEqual(set(sheet["views"]), set(VIEWS))
        self.assertTrue(sheet["meshes"])
        self.assertTrue(sheet["views"]["isometric"]["ids"].getbbox())
        self.assertEqual(sheet["metersPerUnit"], 0.001)
        saved = export(
            Sheet(
                version=sheet["version"],
                source="plasticity",
                marks=[Mark(view="isometric", coords=[0.5, 0.5])],
            )
        )
        self.assertTrue(load_review(saved["reference"])["current"])
        self.assertEqual(len(inspect_review(source="plasticity").content), 9)
        self.assertEqual(bridge.capture(kind="check")["revision"], data["revision"])
        refresh_review("plasticity")
        self.assertNotEqual(bridge.capture(kind="check")["revision"], data["revision"])
        self.assertEqual(set(bridge.capture()["views"]), set(VIEWS))
