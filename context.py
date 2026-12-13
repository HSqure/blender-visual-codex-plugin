"""Immutable design references, shared by the MCP app and loopback viewer."""

import base64
import json
import re
import secrets
import time
import zlib
from pathlib import Path
from typing import Literal

from PIL import Image, ImageDraw, ImageOps
from pydantic import BaseModel, Field

from review import PORT, box_pixels, capture, png, unproject

CACHE = Path.home() / ".cache" / "blender-visual" / str(PORT)
Source = Literal["blender", "plasticity"]
Mode = Literal["isolate", "context"]


class Mark(BaseModel):
    view: Literal["top", "front", "right", "isometric"]
    coords: list[float] = Field(min_length=2, max_length=4)
    note: str = Field(default="", max_length=500)


class Sheet(BaseModel):
    source: Source = "blender"
    version: str
    scopes: list[str] = []
    mode: Mode = "isolate"
    selected: list[str] = []
    marks: list[Mark] = Field(default_factory=list, max_length=24)


def revision():
    try:
        return str((CACHE / "refresh").stat().st_mtime_ns)
    except FileNotFoundError:
        return "0"


def refresh():
    CACHE.mkdir(exist_ok=True, parents=True)
    (CACHE / "refresh").touch()
    return revision()


def collect(source, scopes, mode, body_ids=None):
    if source == "blender":
        if body_ids:
            raise ValueError("body_ids requires Plasticity")
        rev = revision()
        data = capture(scopes, mode)
        data["source"] = "blender"
        return rev, data
    if source != "plasticity" or (body_ids and scopes):
        raise ValueError("Use a single valid review source and scope")
    from plasticity import bridge

    result = bridge.capture(body_ids, kind="model", scopes=scopes, mode=mode)
    if result.get("busy"):
        raise RuntimeError("Plasticity is busy. Retry after the operation completes.")
    return result["revision"], result["sheet"]


def preview(data):
    # One lossless PNG per view. Green/blue hold the two bytes of an object ID.
    frames = {}
    for name, frame in data["views"].items():
        raw = frame["ids"].tobytes()
        bands = [Image.frombytes("L", frame["ids"].size, raw[i::2]) for i in (0, 1)]
        frames[name] = png(Image.merge("RGB", [frame["shade"], *bands]))
    return {**data, "views": frames}


def render(frame, chosen, selected, overlay=None):
    ids = frame["ids"].convert("I")
    palette = [0] + [3 if i in selected else 2 if i in chosen else 1 for i in range(1, 65536)]
    classes = ids.point(palette, "L")
    image = Image.new("RGB", ids.size, "#3d3d3d")
    for n, low, high in [
        (1, "#414141", "#777777"),
        (2, "#333333", "#dddddd"),
        (3, "#5c4929", "#e4d2b1"),
    ]:
        mask = classes.point([255 if i == n else 0 for i in range(256)])
        image.paste(ImageOps.colorize(frame["shade"], low, high), mask=mask)
    if selected and overlay:
        wire = Image.frombytes("L", ids.size, zlib.decompress(base64.b64decode(overlay)))
        wire = Image.composite(
            wire,
            Image.new("L", ids.size),
            classes.point([255 if i == 3 else 0 for i in range(256)]),
        )
        for layer, color in enumerate(("#ff9900", "#ffa028"), 1):
            image.paste(
                color, (0, 0, *ids.size), wire.point([255 if i == layer else 0 for i in range(256)])
            )
    return image


def make_context(data, sheet):
    names = [obj["name"] for obj in data["objects"]]
    selected = {names.index(name) + 1 for name in sheet.selected}
    chosen = set(data["chosen"])
    images = {
        view: render(frame, chosen, selected, data.get("overlays", {}).get(view))
        for view, frame in data["views"].items()
    }
    marks, details = [], {}
    size = data["size"]
    for number, mark in enumerate(sheet.marks, 1):
        view = mark.view
        frame = data["views"][view]
        box = box_pixels(mark.coords, size)
        x0, y0, x1, y1 = box
        x, y = (x0 + x1) // 2, (y0 + y1) // 2
        ids = frame["ids"].crop(box).convert("I").getcolors(65536)
        objects = [names[i - 1] for _, i in sorted(ids, reverse=True) if i]
        hit = frame["ids"].getpixel((x, y))
        depth = frame["depth"].getpixel((x, y)) / 65535
        world = (
            unproject(view, data["center"], data["span"], (x + 0.5) / size, (y + 0.5) / size, depth)
            if hit
            else None
        )
        marks.append(
            {
                **mark.model_dump(),
                "number": number,
                "objects": objects,
                "world": world,
                "surface": names[hit - 1] if hit else None,
            }
        )
        draw = ImageDraw.Draw(images[view])
        color = "#ffbc66"
        if len(mark.coords) == 4:
            draw.rectangle((x0, y0, x1 - 1, y1 - 1), outline=color, width=3)
        else:
            draw.ellipse((x - 6, y - 6, x + 6, y + 6), outline=color, width=3)
        tx, ty = min(size - 15, x0 + 13), max(15, y0 - 14)
        draw.ellipse((tx - 13, ty - 13, tx + 13, ty + 13), fill=color)
        draw.text((tx, ty), str(number), fill="#161b20", anchor="mm", font_size=16)
        margin = 24 if len(mark.coords) == 4 else 90
        details["detail-" + str(number)] = images[view].crop(
            (
                max(0, x0 - margin),
                max(0, y0 - margin),
                min(size, x1 + margin),
                min(size, y1 + margin),
            )
        )
    meta = {k: v for k, v in data.items() if k not in {"views", "overlays", "tree", "meshes"}}
    return {
        **meta,
        "selected": sheet.selected,
        "marks": marks,
        "projection": "orthographic, axes = right/up/away, coords = normalized top-left, world = center pixel in "
        + ("mm" if data.get("source") == "plasticity" else "Blender units"),
        "images": {name: png(image) for name, image in {**images, **details}.items()},
    }


def export(sheet):
    _, data = collect(sheet.source, sheet.scopes, sheet.mode)
    if sheet.version != data["version"]:
        raise ValueError("截图已过期，请刷新并重新标记")
    result = make_context(data, sheet)
    CACHE.mkdir(exist_ok=True, parents=True)
    for old in CACHE.glob("*.json"):
        if re.fullmatch(r"[a-f0-9]{24}", old.stem) and old.stat().st_mtime < time.time() - 604800:
            old.unlink(missing_ok=True)
    key = secrets.token_hex(12)
    result["reference"] = key
    (CACHE / (key + ".json")).write_text(json.dumps(result), encoding="utf8")
    return result


def load_review(reference):
    if not re.fullmatch(r"[a-f0-9]{24}", reference):
        raise ValueError("无效的审阅编号")
    data = json.loads((CACHE / (reference + ".json")).read_text(encoding="utf8"))
    try:
        _, current = collect(data.get("source", "blender"), data["scopes"], data["mode"])
        data["current"] = data["version"] == current["version"]
    except (OSError, RuntimeError, ValueError) as err:
        data.update(current=None, verificationError=str(err))
    if data["current"] is not True:
        for mark in data["marks"]:
            mark.update(world=None, surface=None, expired=True)
    return data
