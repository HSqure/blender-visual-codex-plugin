"""Read-only Plasticity adapter. One local MCP session per viewer/server process."""

import asyncio
import atexit
import hashlib
import json
import math
import os
import threading
import tomllib
from concurrent.futures import Future
from pathlib import Path
from tempfile import TemporaryDirectory
from xml.etree import ElementTree as ET

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client
from mcp.shared.exceptions import McpError

# Load the native array and GL modules before FastMCP begins reading stdio on Windows.
from cad_mesh import native_geometry, solid_sheet
from context import CACHE

VIEWS = ("top", "isometric", "front", "right")
SVG = "{http://www.w3.org/2000/svg}"
SHAPES = {"path": ("d",), "polyline": ("points",), "ellipse": ("cx", "cy", "rx", "ry", "transform")}


def parameters():
    home = Path(os.environ.get("CODEX_HOME", Path.home() / ".codex"))
    try:
        config = tomllib.loads((home / "config.toml").read_text("utf-8-sig"))
        entry = config["mcp_servers"]["plasticity"]
        command = entry["command"]
        script = entry["args"][0]
    except (OSError, KeyError, IndexError, tomllib.TOMLDecodeError) as exc:
        raise RuntimeError(
            "Configure PlasticityMCP in Codex first (mcp_servers.plasticity)."
        ) from exc
    if (
        entry.get("enabled") is False
        or Path(command).name.lower() not in ("node", "node.exe")
        or not Path(script).is_absolute()
        or not Path(script).is_file()
        or Path(script).name != "index.js"
    ):
        raise RuntimeError("Enable PlasticityMCP with node and an absolute dist/index.js path.")
    return StdioServerParameters(command=command, args=[script, "--catalog=full"])


def feature_span(tag, attrs):
    """Conservative projected size in mm for one complete Plasticity SVG feature."""
    if tag == "ellipse":
        return 2 * max(float(attrs["rx"]), float(attrs["ry"]))
    if tag == "polyline":
        text = attrs["points"]
    else:
        text = attrs["d"]
        tokens = text.split()
        if len(tokens) == 11 and tokens[0] == "M" and tokens[3] == "A":
            # Major arcs can have endpoints arbitrarily close to each other.
            lo, hi = sorted(map(float, tokens[4:6]))
            chord = math.hypot(
                float(tokens[1]) - float(tokens[9]), float(tokens[2]) - float(tokens[10])
            )
            if lo <= 0:
                return chord
            diameter = max(2 * hi, chord)
            return diameter if tokens[7] == "1" else min(diameter, chord * hi / lo)
        # Absolute Béziers lie inside their control hull. Unknown commands stay visible.
        text = text.translate(str.maketrans("MLQC", "    "))
    try:
        points = list(map(float, text.replace(",", " ").split()))
    except ValueError:
        return None
    if len(points) < 4 or len(points) % 2:
        return None
    x, y = points[::2], points[1::2]
    return max(max(x) - min(x), max(y) - min(y))


def drawing_layers(group):
    # Half-octave buckets keep the number of per-frame decisions independent of
    # edge count. Retain each analytic command so zoom never needs another export.
    layers = {"visible": {}, "hidden": {}}
    for el in group:
        tag = el.tag.removeprefix(SVG)
        if tag not in SHAPES:
            continue
        attrs = {k: el.attrib[k] for k in SHAPES[tag] if k in el.attrib}
        span = feature_span(tag, attrs)
        key = math.ceil(2 * math.log2(span)) if span and span > 0 and math.isfinite(span) else None
        paths, others = layers[el.attrib["class"]].setdefault(key, ([], []))
        if tag == "polyline":
            paths.append("M" + attrs["points"])
        elif tag == "path" and attrs["d"].startswith("M"):
            paths.append(attrs["d"])
        else:
            others.append(ET.Element(tag, attrs))

    result = {}
    for layer, buckets in layers.items():
        output = []
        for key, (paths, others) in buckets.items():
            node = ET.Element("g")
            if key is not None:
                node.set("data-span", str(2 ** (key / 2)))
            node.extend(others)
            for i in range(0, len(paths), 256):
                ET.SubElement(node, "path", d=" ".join(paths[i : i + 256]))
            output.append(ET.tostring(node, encoding="unicode"))
        result[layer] = "".join(output)
    return result


def drawing(path, info):
    # Only accept native drawing primitives. No styles, links or scripts from the file.
    root = ET.parse(path).getroot()
    sizes = {v["view"]: v["sizeMm"] for v in info["views"]}
    result = {}
    # Upstream lays out bottom-aligned views with equal outer margins and double gaps.
    margin = (info["heightMm"] - max(h for w, h in sizes.values())) / 2
    left = margin
    for name in VIEWS:
        group = root.find(f"{SVG}g[@id='view-{name}']")
        if group is None:
            raise ValueError(f"Missing Plasticity projection: {name}")
        width, height = sizes[name]
        y = info["heightMm"] - margin - height
        layers = drawing_layers(group)
        if not layers["visible"] or min(width, height) <= 0:
            raise ValueError(f"Empty Plasticity projection: {name}")
        result[name] = {
            "sizeMm": [width, height],
            "features": len(group),
            "box": [left, y, width, height],
            "transform": group.attrib["transform"],
            **layers,
        }
        left += width + 2 * margin
    return result


def refresh_signal():
    """Notify other local viewers even if an edit preserved the geometry summary."""
    CACHE.mkdir(exist_ok=True, parents=True)
    (CACHE / "plasticity-refresh").touch()


def signature(state, bodies, ids):
    try:
        signal = (CACHE / "plasticity-refresh").stat().st_mtime_ns
    except FileNotFoundError:
        signal = 0
    keys = ("window", "undoDepth", "redoDepth", "bodyCount")
    raw = json.dumps([signal, [state.get(k) for k in keys], bodies, ids], sort_keys=True)
    return hashlib.sha256(raw.encode()).hexdigest()


async def snapshot(
    call, body_ids, known_revision, kind="drawing", scopes=(), mode="isolate", expected_scene=""
):
    state = await call("native_status")
    if not state.get("connected"):
        await call("native_connect")
        state = await call("native_status")
    if state.get("busy"):
        return {"busy": True, "revision": known_revision}
    items = (await call("list_bodies"))["bodies"]
    bodies = [
        {k: v for k, v in b.items() if k != "selected"}
        for b in items
        if b["type"] == "Solid" or (kind != "drawing" and b["type"] == "Sheet")
    ]
    filters = sorted(body_ids) if kind == "drawing" else []
    if kind != "check":
        scene = signature(state, [b for b in bodies if b["type"] == "Solid"], [])
        if expected_scene and scene != expected_scene:
            return {"busy": True, "stale": True, "revision": known_revision}
    groups = []
    if kind in ("model", "check"):
        references = (await call("list_reference_meshes"))["meshes"]
        for ref in references:
            bodies.append(
                {
                    **{
                        k: v
                        for k, v in ref.items()
                        if k in ("name", "visible", "triangles", "boundsMm")
                    },
                    "type": "Reference",
                    "id": f"R{ref['id']}",
                }
            )
        groups = (await call("list_groups"))["groups"]
    revision = signature(state, [bodies, groups], filters)
    if kind == "check" or known_revision == revision:
        return {"revision": revision}
    available = {b["id"] for b in bodies}
    if kind == "model":
        labels = {f"#{b['id']} · {b.get('name') or b['type']}": b["id"] for b in bodies}
        if body_ids:
            if not set(body_ids) <= available:
                raise ValueError("Body unavailable. Select All to reset the filter.")
            scopes = ["object:" + name for name, i in labels.items() if i in body_ids]
        else:
            names = [s[7:] for s in scopes if s.startswith("object:")]
            if not set(names) <= labels.keys():
                raise ValueError("Solid unavailable. Select All to reset the filter.")
            body_ids = [labels[name] for name in names]
    if not set(body_ids) <= available:
        raise ValueError("Solid unavailable. Select All to reset the filter.")
    ids = list(dict.fromkeys(body_ids)) or [b["id"] for b in bodies if b.get("visible", True)]
    if kind == "model" and not body_ids:
        ids.extend(i for name, i in labels.items() if "show:" + name in scopes and i not in ids)
    data = {
        "source": "plasticity",
        "windowId": state["window"]["targetId"],
        "revision": revision,
        "title": state["window"]["title"],
        "bodies": bodies,
        "bodyIds": body_ids,
        "ids": ids,
        "units": "mm",
        "views": {},
    }
    if kind == "model":
        data["history"] = [state.get("undoDepth"), state.get("redoDepth")]
        data["groups"] = groups

        async def read_geometry(target, bodies):
            return await native_geometry(parameters(), target, bodies)

        sheet = await solid_sheet(call, data, list(scopes), mode, read_geometry)
        sheet["drawingRevision"] = scene
        after = await call("native_status")
        if after.get("busy") or signature(after, [bodies, groups], filters) != revision:
            return {"busy": True, "revision": known_revision}
        return {"revision": revision, "sheet": sheet}
    if ids:
        with TemporaryDirectory(prefix="visual-cad-") as directory:
            path = Path(directory) / "views.svg"
            info = await call(
                "export_drawing", path=str(path), ids=ids, views=list(VIEWS), hiddenLines=True
            )
            after = await call("native_status")
            if after.get("busy") or signature(after, [bodies, groups], filters) != revision:
                return {"busy": True, "revision": known_revision}
            data["views"] = drawing(path, info)
    return data


async def session(requests, request):
    async with stdio_client(parameters()) as streams, ClientSession(*streams) as client:
        await client.initialize()

        async def call(tool, **args):
            result = await client.call_tool(tool, args)
            text = result.content[0].text
            if result.isError:
                raise RuntimeError(text)
            return json.loads(text)

        while request:
            future, args = request
            try:
                async with asyncio.timeout(42):
                    data = await snapshot(call, *args)
            except (
                McpError,
                OSError,
                RuntimeError,
                ValueError,
                KeyError,
                IndexError,
                TypeError,
                ET.ParseError,
            ) as exc:
                future.set_exception(RuntimeError(str(exc) or "Plasticity capture timed out"))
                return
            future.set_result(data)
            try:
                request = await asyncio.wait_for(requests.get(), 60)
            except TimeoutError:
                return
            if request is None:
                requests.put_nowait(None)


class Bridge:
    """Serialize RPCs on one event loop shared by HTTP and FastMCP worker threads.

    The SDK requires each stdio session to enter and exit on the same task.
    Idle sessions release the child process after a minute.
    """

    def __init__(self):
        self.lock = threading.Lock()
        self.thread = None

    async def serve(self):
        self.loop = asyncio.get_running_loop()
        self.requests = asyncio.Queue()
        self.ready.set()
        while request := await self.requests.get():
            try:
                await session(self.requests, request)
            except (ExceptionGroup, McpError, OSError, RuntimeError, ValueError, TypeError) as exc:
                while isinstance(exc, ExceptionGroup):
                    exc = exc.exceptions[0]
                future = request[0]
                if not future.done():
                    future.set_exception(RuntimeError(f"Plasticity MCP: {exc}"))

    def capture(
        self,
        body_ids=None,
        known_revision="",
        kind="drawing",
        scopes=(),
        mode="isolate",
        expected_scene="",
    ):
        ids = body_ids if body_ids is not None else []
        if not isinstance(ids, list) or any(type(i) != int or i < 0 for i in ids):
            raise ValueError("Expected non-negative Plasticity body IDs")
        with self.lock:
            if not self.thread or not self.thread.is_alive():
                self.ready = threading.Event()
                self.thread = threading.Thread(
                    target=lambda: asyncio.run(self.serve()), daemon=True
                )
                self.thread.start()
                self.ready.wait()
            future = Future()
            self.loop.call_soon_threadsafe(
                self.requests.put_nowait,
                (future, (ids, known_revision, kind, scopes, mode, expected_scene)),
            )
            try:
                return future.result(timeout=48)
            except TimeoutError as exc:
                raise RuntimeError("Plasticity MCP timed out") from exc

    def close(self):
        if self.thread and self.thread.is_alive():
            self.loop.call_soon_threadsafe(self.requests.put_nowait, None)
            self.thread.join(3)


bridge = Bridge()
atexit.register(bridge.close)
