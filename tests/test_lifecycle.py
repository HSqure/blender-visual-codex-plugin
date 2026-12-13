"""Opt-in real Windows app-server and browser test, only on tests/fixture.ps1."""

import json
import os
import subprocess
import sys
import unittest
from pathlib import Path

from review import PORT, ROOT, capture, command


@unittest.skipUnless(
    os.getenv("VISUAL_TEST_PID") and os.getenv("VISUAL_LIFECYCLE"), "Isolated lifecycle test only"
)
class Lifecycle(unittest.TestCase):
    def test_ten_edits(self):
        from playwright.sync_api import sync_playwright

        fixture = Path(os.environ["VISUAL_TEST_DIR"]) / "sample.blend"
        pid = int(os.environ["VISUAL_TEST_PID"])
        self.assertNotEqual(PORT, 9876)
        current = capture()
        self.assertEqual(current["process"], pid)
        self.assertEqual(Path(current["file"]), fixture)
        config = {
            "command": sys.executable,
            "args": [str(ROOT / "server.py")],
            "env.BLENDER_PORT": str(PORT),
        }
        argv = ["codex", "app-server"]
        for key, value in config.items():
            argv.extend(["-c", f"mcp_servers.review-fixture.{key}={json.dumps(value)}"])
        proc = subprocess.Popen(
            argv,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            encoding="utf8",
        )
        self.addCleanup(proc.terminate)

        def request(method, params, number=None):
            message = {"method": method, "params": params}
            if number:
                message["id"] = number
            proc.stdin.write(json.dumps(message) + "\n")
            proc.stdin.flush()
            if number:
                for line in proc.stdout:
                    reply = json.loads(line)
                    if reply.get("id") == number:
                        if "error" in reply:
                            raise RuntimeError(reply["error"])
                        return reply["result"]
                raise RuntimeError("app-server disconnected")

        request(
            "initialize",
            {
                "clientInfo": {"name": "review-test", "version": "1"},
                "capabilities": {"experimentalApi": True},
            },
            1,
        )
        request("initialized", {})
        thread = request("thread/start", {"ephemeral": True}, 2)["thread"]["id"]

        def call(name, **args):
            result = request(
                "mcpServer/tool/call",
                {"threadId": thread, "server": "review-fixture", "tool": name, "arguments": args},
                3,
            )
            if result.get("isError"):
                raise RuntimeError(result["content"][0]["text"])
            return result

        scopes = ["parent:Fixture", "hide:Side"]
        opened = call("open_review", scopes=scopes)
        self.assertEqual(opened["_meta"]["sheet"]["process"], pid)

        viewer = subprocess.Popen(
            [sys.executable, "viewer.py", "--no-open", "--scope", scopes[0], "--scope", scopes[1]],
            stdout=subprocess.PIPE,
            encoding="utf8",
        )
        self.addCleanup(viewer.terminate)
        url = viewer.stdout.readline().strip()
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel="chrome", args=["--enable-unsafe-swiftshader"])
            page = browser.new_page()
            page.goto(url)
            page.wait_for_function("()=>sheet && !busy")
            bar = page.locator("#divider").bounding_box()
            page.mouse.move(bar["x"] + 3, 200)
            page.mouse.down()
            page.mouse.move(bar["x"] - 47, 200)
            page.mouse.up()
            self.assertAlmostEqual(
                page.locator("#model-list").bounding_box()["width"], 360, delta=2
            )
            page.locator("#projection").click()
            self.assertEqual(page.locator("#projection").get_attribute("aria-checked"), "true")
            page.locator("#isometric canvas").click()
            self.assertEqual(page.evaluate("names()"), ["Cube"])
            page.locator("#projection").click()
            page.locator(".item-name", has_text="Cube").dblclick()
            page.wait_for_timeout(300)
            self.assertTrue(page.evaluate("Object.values(pan).every(p=>p.zoom!==1)"))
            page.locator("#right canvas").hover()
            before = page.evaluate("Object.values(pan).map(p=>p.zoom)")
            page.mouse.wheel(0, -100)
            page.wait_for_timeout(350)
            after = page.evaluate("Object.values(pan).map(p=>p.zoom)")
            self.assertEqual(before[:-1], after[:-1])
            self.assertNotEqual(before[-1], after[-1])
            page.mouse.down(button="right")
            page.mouse.move(850, 500)
            page.mouse.up(button="right")
            page.locator("[value=pin]").click()
            page.locator("#front canvas").click()
            page.locator("#marks input").fill("preserve this note")
            page.locator("#fold").click()
            page.locator("#search").focus()
            page.evaluate("window.instance = Math.random()")
            state = """()=>[window.instance,scopes,names(),activeView,[...collapsed],Object.values(pan).map(p=>[p.zoom,p.x,p.y]),document.activeElement.id]"""
            initial = page.evaluate(state)
            self.assertEqual(initial[2], ["Cube"])
            self.assertTrue(initial[4])
            page.route(
                "**/sheet_capture",
                lambda route: route.fulfill(status=400, json={"error": "transient error"}),
                times=1,
            )
            for n in range(10):
                old = page.evaluate("rev")
                command(f"""import os
if os.getpid()!={pid} or bpy.data.filepath!={str(fixture)!r}:
    raise RuntimeError("Unexpected Blender instance")
bpy.data.objects["Cube"].scale.z={0.6 + n / 20}
bpy.context.view_layer.update()""")
                result = call("inspect_review", scopes=scopes)
                self.assertEqual(sum(c["type"] == "image" for c in result["content"]), 4)
                meta = json.loads(result["content"][0]["text"])
                self.assertEqual(meta["process"], pid)
                self.assertEqual(page.evaluate("rev"), old)
                call("refresh_review")
                if not n:
                    page.wait_for_function(
                        "()=>document.getElementById('info').textContent.includes('transient error')",
                        timeout=9000,
                    )
                    self.assertEqual(page.evaluate("rev"), old)
                page.wait_for_function(
                    "v=>sheet.version===v && !busy", arg=meta["version"], timeout=13000
                )
                self.assertNotEqual(page.evaluate("rev"), old)
                self.assertTrue(
                    page.evaluate("Object.values(canvases).every(c=>c.dataset.renderer==='three')")
                )
                self.assertEqual(page.evaluate(state), initial)
                self.assertEqual(len(page.context.pages), 1)
                self.assertEqual(page.evaluate("marks.length"), 0)
                self.assertIn("preserve this note", page.locator("#history").inner_text())
                self.assertFalse(page.evaluate("'coords' in expired[0]"))
                print(f"Inspection {n + 1}/10 OK", flush=True)
            browser.close()
        proc.stdin.close()
        proc.wait(timeout=20)
        proc.stdout.close()
        viewer.terminate()
        viewer.wait(timeout=5)
        viewer.stdout.close()
