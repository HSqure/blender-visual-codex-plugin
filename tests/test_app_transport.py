import json
import os
import unittest
from unittest.mock import patch

import server


class AppTransport(unittest.TestCase):
    def setUp(self):
        self.mesh = {"key": "k", "position": "a" * 2_000_000, "faces": "b", "edges": "c"}
        self.sheet = {
            "source": "plasticity",
            "scene": "Plasticity",
            "drawn": [1],
            "views": {},
            "meshes": {"k": self.mesh},
        }

    def test_initial_and_refresh_fit_and_reassemble_without_recapture(self):
        with patch.object(server, "collect", return_value=("rev", self.sheet)):
            opened = server.open_review(source="plasticity")
            refreshed = server.sheet_capture([], "isolate", "plasticity")
        self.assertLess(len(opened.model_dump_json()), 1024)
        self.assertEqual(opened.meta, refreshed.structuredContent)
        self.assertNotIn("meshes", opened.meta["sheet"])
        self.assertIn("meshes", self.sheet)
        data = ""
        while True:
            result = server.geometry([{"key": "k"}], "plasticity", len(data))
            self.assertLess(len(result.model_dump_json()), 512 * 1024)
            chunk = result.structuredContent
            self.assertGreater(len(chunk["items"][0]), 0)
            data += chunk["items"][0]
            if not chunk["more"]:
                break
        self.assertEqual(json.loads(data), self.mesh)

    def test_bad_cad_keys_and_offsets_never_query_blender(self):
        with patch.object(server, "mesh_detail") as blender:
            for items, offset in [([], 0), ([{"key": "../unknown"}], 0), ([{"key": "k"}], -1)]:
                with self.assertRaises(ValueError):
                    server.geometry(items, "plasticity", offset)
            blender.assert_not_called()

    def test_blender_geometry_still_uses_evaluated_meshes(self):
        items = [{"name": "Cube", "key": "key"}]
        with patch.object(server, "mesh_detail", return_value=items) as blender:
            self.assertEqual(server.geometry(items).structuredContent["items"], items)
            blender.assert_called_once_with(items)

    def test_eviction_never_evicts_a_key_reused_by_the_current_sheet(self):
        cache = server.MeshCache(limit=6)
        cache.store({"a": "a", "b": "b"})
        cache.store({"a": "a", "c": "c"})
        with self.assertRaises(ValueError):
            cache.chunk("b", 0)
        with self.assertRaises(ValueError):
            cache.store({"d": "oversize"})
        for key in ("a", "c"):
            self.assertEqual(json.loads(cache.chunk(key, 0)["items"][0]), key)


@unittest.skipUnless(os.getenv("VISUAL_APP_TEST"), "Requires Chrome and Playwright")
class AppFrame(unittest.TestCase):
    def setUp(self):
        from playwright.sync_api import sync_playwright

        pw = self.enterContext(sync_playwright())
        browser = pw.chromium.launch(channel="chrome", args=["--enable-unsafe-swiftshader"])
        self.addCleanup(browser.close)
        self.page = browser.new_page()
        self.page.set_content("<iframe style='width:1024px;height:640px'></iframe>")
        self.page.evaluate(
            """html => {
          const frame = document.querySelector('iframe');
          window.calls = [];
          window.send = msg => frame.contentWindow.postMessage({jsonrpc:'2.0', ...msg}, '*');
          window.addEventListener('message', ({data:m}) => {
            if (m.method === 'ui/initialize') send({id:m.id, result:{}});
            if (m.method === 'tools/call') calls.push(m);
          });
          frame.srcdoc = html;
        }""",
            server.html(),
        )

    def test_late_initial_sheet_survives_inflight_fallback(self):
        from PIL import Image

        from review import AXES

        self.page.wait_for_function("calls.length === 1")
        frame = {"shade": Image.new("L", (2, 2)), "ids": Image.new("I;16", (2, 2))}
        sheet = server.preview(
            {
                "source": "plasticity",
                "file": "Knee",
                "version": "new",
                "mode": "isolate",
                "scopes": [],
                "objects": [],
                "drawn": [],
                "chosen": [],
                "tree": {"kind": "scene", "name": "CAD", "children": []},
                "size": 2,
                "span": 1,
                "center": [0, 0, 0],
                "axes": AXES,
                "views": dict.fromkeys(AXES, frame),
            }
        )
        self.page.evaluate(
            """sheet => {
          send({method:'ui/notifications/tool-result',params:{_meta:{sheet,revision:'new'}}});
          send({id:calls[0].id,error:{message:'fallback failed'}});
        }""",
            sheet,
        )
        self.page.frame_locator("iframe").locator("#project", has_text="Knee").wait_for(
            timeout=4000
        )

    def test_cad_tree_starts_collapsed_and_blender_keeps_compact_rows(self):
        self.page.wait_for_function("calls.length === 1")
        self.page.evaluate("send({id:calls[0].id,error:{message:'offline'}})")
        frame = self.page.frames[-1]
        frame.wait_for_function("!busy")
        frame.evaluate("""() => {
          sheet = {source:'plasticity', drawn:[1], tree:{
            kind:'scene', name:'Plasticity', children:[{
              name:'Ankle', kind:'collection', identity:'group:1',
              children:[{id:1, name:'#20 · Cup', kind:'MESH', reviewable:true}]
            }]
          }};
          document.body.classList.add('plasticity');
          buildTree(true);
        }""")
        items = frame.locator(".item-name")
        self.assertEqual(items.count(), 2)
        frame.locator(".treeitem").nth(1).locator(".disclosure").click()
        self.assertEqual(items.last.text_content(), "Cup")
        self.assertEqual(items.last.locator("..").bounding_box()["height"], 28)
        frame.evaluate("""() => {
          sheet.source = 'blender';
          document.body.classList.remove('plasticity');
          buildTree(true);
        }""")
        self.assertEqual(items.last.text_content(), "#20 · Cup")
        self.assertEqual(items.last.locator("..").bounding_box()["height"], 19)

    def test_retry_after_failed_switch_targets_plasticity(self):
        self.page.wait_for_function("calls.length === 1")
        self.page.evaluate("send({id:calls[0].id, error:{message:'offline'}})")
        ui = self.page.frame_locator("iframe")
        ui.locator("#sources [value=plasticity]").click()
        self.page.wait_for_function("calls.length === 2")
        self.page.evaluate("send({id:calls[1].id, error:{message:'timeout'}})")
        ui.locator("#refresh").click()
        self.page.wait_for_function("calls.length === 3")
        self.assertEqual(self.page.evaluate("calls[2].params.arguments.source"), "plasticity")

    def test_cad_input_and_mesh_chunks_use_the_same_source(self):
        self.page.wait_for_function(
            "document.querySelector('iframe').contentDocument.readyState === 'complete'"
        )
        self.page.evaluate("""() => {
          send({method:'ui/notifications/tool-input',params:{arguments:{source:'plasticity'}}});
          window.addEventListener('message', ({data:m}) => {
            if (m.params?.name !== 'geometry') return;
            const text = JSON.stringify({key:'test', position:'ABC'});
            const offset = m.params.arguments.offset;
            const items = [offset ? text.slice(8) : text.slice(0,8)];
            send({id:m.id,result:{structuredContent:{items,more:!offset}}});
          });
        }""")
        self.page.wait_for_function("calls.length === 1")
        self.assertEqual(self.page.evaluate("calls[0].params.arguments.source"), "plasticity")
        frame = self.page.frames[-1]
        result = frame.evaluate("""() => {
          sheet = {source:'plasticity'};
          return fetchGeometry([{key:'test'}]);
        }""")
        self.assertEqual(result, [{"key": "test", "position": "ABC"}])
        self.assertEqual(
            self.page.evaluate(
                "calls.slice(1).map(c=>c.params.arguments).map(a=>[a.source,a.offset])"
            ),
            [["plasticity", 0], ["plasticity", 8]],
        )
