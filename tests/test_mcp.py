import json
import os
import sys
import unittest
from pathlib import Path

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client


class Server(unittest.IsolatedAsyncioTestCase):
    async def test_stdio(self):
        root = Path(__file__).resolve().parents[1]
        params = StdioServerParameters(
            command=sys.executable,
            args=[str(root / "server.py")],
            env={"BLENDER_PORT": os.getenv("BLENDER_PORT", "9876")},
        )
        async with (
            stdio_client(params) as (reader, writer),
            ClientSession(reader, writer) as session,
        ):
            await session.initialize()
            tools = {t.name: t for t in (await session.list_tools()).tools}
            self.assertEqual(
                set(tools),
                {
                    "geometry",
                    "open_review",
                    "read_review",
                    "sheet_capture",
                    "sheet_revision",
                    "save_review",
                },
            )
            uri = tools["open_review"].meta["ui"]["resourceUri"]
            resource = (await session.read_resource(uri)).contents[0]
            self.assertIn("ui/update-model-context", resource.text)
            self.assertIn("高亮选中", resource.text)
            self.assertIn("Highlight Selected", resource.text)
            self.assertIn('id="language"', resource.text)
            self.assertIn("var BlenderVisual", resource.text)
            self.assertEqual(resource.mimeType, "text/html;profile=mcp-app")
            if os.getenv("LIVE_BLENDER"):
                result = await session.call_tool("open_review", {})
                self.assertFalse(result.isError, result.content[0])
                self.assertEqual(len(result.content), 7)
                version = result.meta["sheet"]["version"]
                obj = result.meta["sheet"]["objects"][0]
                response = await session.call_tool(
                    "geometry", {"items": [{"name": obj["name"], "key": obj["key"]}]}
                )
                self.assertEqual(response.structuredContent["items"][0]["key"], obj["key"])
                snapshot = await session.call_tool(
                    "sheet_capture", {"scopes": [], "mode": "isolate"}
                )
                self.assertEqual(snapshot.structuredContent["sheet"]["version"], version)
                saved = await session.call_tool(
                    "save_review",
                    {
                        "sheet": {
                            "version": version,
                            "marks": [{"view": "front", "coords": [0.4, 0.4, 0.6, 0.6]}],
                        }
                    },
                )
                self.assertFalse(saved.isError, saved.content[0])
                read = await session.call_tool("read_review", saved.structuredContent)
                self.assertTrue(json.loads(read.content[0].text)["current"])
                self.assertEqual(len(read.content), 9)
