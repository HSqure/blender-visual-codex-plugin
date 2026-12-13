"""Local, read-only bridge to MCP for Blender's JSON socket."""

import base64
import hashlib
import io
import json
import math
import os
import socket
import zlib
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent
PORT = int(os.getenv("BLENDER_PORT", "9876"))
# Screen right, screen up, direction away from viewer. Blender world axes.
a, b, c = 1 / math.sqrt(2), 1 / math.sqrt(6), 1 / math.sqrt(3)
AXES = {
    "top": [[1, 0, 0], [0, 1, 0], [0, 0, -1]],
    "front": [[1, 0, 0], [0, 0, 1], [0, 1, 0]],
    "right": [[0, 1, 0], [0, 0, 1], [-1, 0, 0]],
    "isometric": [[a, a, 0], [-b, b, 2 * b], [-c, c, -c]],
}


def command(code):
    payload = json.dumps({"type": "execute_code", "params": {"code": code}}).encode()
    with socket.create_connection(("127.0.0.1", PORT), timeout=5) as conn:
        conn.settimeout(45)
        conn.sendall(payload)
        buf = bytearray()
        while len(buf) < 64 * 1024 * 1024:
            part = conn.recv(262144)
            if not part:
                raise ConnectionError("Blender 连接中断")
            buf.extend(part)
            if buf[-1:] == b"}":
                try:
                    response = json.loads(buf)
                    break
                except json.JSONDecodeError:
                    continue
        else:
            raise ValueError("Blender 响应过大")
    if response["status"] != "success":
        message = response.get("message", "Blender 执行失败")
        try:
            details = json.loads(message)
        except json.JSONDecodeError:
            details = {}
        raise RuntimeError(
            details.get("message", message) if isinstance(details, dict) else message
        )
    return response["result"]["result"].strip()


def unproject(view, center, span, x, y, depth):
    offsets = [x - 0.5, 0.5 - y, depth - 0.5]
    return [
        round(c + span * sum(a * b for a, b in zip(axis, offsets)), 7)
        for c, axis in zip(center, zip(*AXES[view]))
    ]


def box_pixels(coords, size):
    if len(coords) not in (2, 4) or not all(0 <= v <= 1 for v in coords):
        raise ValueError("坐标需要在 0–1 之间")
    x, y = coords[:2]
    a, b = coords[-2:]
    left = min(size - 1, int(min(x, a) * size))
    top = min(size - 1, int(min(y, b) * size))
    return (
        left,
        top,
        max(left + 1, math.ceil(max(x, a) * size)),
        max(top + 1, math.ceil(max(y, b) * size)),
    )


def png(image):
    out = io.BytesIO()
    image.save(out, format="PNG", compress_level=3)
    return base64.b64encode(out.getvalue()).decode()


def evaluate(args):
    script = f"ARGS={args!r}\nAXES={AXES!r}\n" + (ROOT / "capture.py").read_text(encoding="utf8")
    output = command(script)
    for line in reversed(output.splitlines()):
        if line.startswith("BV_RESULT="):
            return json.loads(line.removeprefix("BV_RESULT="))
    raise RuntimeError("Blender 未返回采集结果，请检查插件连接和控制台日志")


def mesh_detail(items):
    if (
        not isinstance(items, list)
        or not 1 <= len(items) <= 64
        or any(
            not isinstance(item, dict)
            or not isinstance(item.get("name"), str)
            or not isinstance(item.get("key"), str)
            for item in items
        )
    ):
        raise ValueError("无效的组件请求")
    return evaluate({"detail": items})


def capture(scopes=(), mode="isolate", size=768):
    if mode not in ("isolate", "context") or not 64 <= size <= 1536:
        raise ValueError("无效的显示模式或尺寸")
    args = {"scopes": sorted(set(scopes)), "mode": mode, "size": size}
    data = evaluate(args)
    data.update(args)
    data["version"] = hashlib.sha256(json.dumps(data, sort_keys=True).encode()).hexdigest()[:24]
    for frame in data["views"].values():
        for key in frame:
            raw = zlib.decompress(base64.b64decode(frame[key]))
            frame[key] = Image.frombytes("L" if key == "shade" else "I;16", (size, size), raw)
    return data
