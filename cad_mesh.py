"""Adapt Plasticity bodies and loaded reference triangles to millimetre, Z-up views."""

import asyncio
import base64
import hashlib
import json
import zlib
from pathlib import Path
from tempfile import TemporaryDirectory

import moderngl as gl
import numpy as np
from PIL import Image

from review import AXES


def packed(array):
    return base64.b64encode(zlib.compress(array.tobytes(), 2)).decode()


def mesh(path):
    raw = path.read_bytes()
    if len(raw) < 84 or len(raw) != 84 + 50 * int.from_bytes(raw[80:84], "little"):
        raise ValueError("Invalid Plasticity binary STL")
    triangles = np.frombuffer(raw, dtype="<3f4,(3,3)<f4,<u2", offset=84)["f1"]
    return triangle_mesh(triangles)


def triangle_mesh(triangles):
    if not len(triangles) or not np.isfinite(triangles).all():
        raise ValueError("Empty or non-finite Plasticity mesh")
    pts, index = np.unique(triangles.reshape(-1, 3), axis=0, return_inverse=True)
    faces = index.astype("<u4").reshape(-1, 3)
    # STL has no original edge IDs. Suppress coplanar tessellation diagonals.
    normals = np.cross(triangles[:, 1] - triangles[:, 0], triangles[:, 2] - triangles[:, 0])
    normals /= np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-30)
    pairs = np.sort(faces[:, [0, 1, 1, 2, 2, 0]].reshape(-1, 2), axis=1)
    edges, first, reverse, count = np.unique(
        pairs, axis=0, return_index=True, return_inverse=True, return_counts=True
    )
    last = np.zeros_like(first)
    np.maximum.at(last, reverse.ravel(), np.arange(len(pairs)))
    cosine = (normals[first // 3] * normals[last // 3]).sum(axis=1)
    edges = edges[(count != 2) | (cosine < 0.999999)]
    lo, hi = pts.min(0).astype(float), pts.max(0).astype(float)
    origin = (hi + lo) / 2
    pts = (pts - origin).astype("<f4")
    key = hashlib.blake2b(triangles.tobytes(), digest_size=16).hexdigest()
    meta = {
        "origin": origin.tolist(),
        "extent": (hi - lo).tolist(),
        "key": key,
        "bytes": pts.nbytes + faces.nbytes + edges.nbytes,
    }
    return meta, pts, faces, edges


def rasterize(parts, center, span, size=768):
    # A standalone offscreen buffer supplies annotation depth and image fallbacks.
    ctx = gl.create_standalone_context()
    try:
        program = ctx.program(
            vertex_shader="""#version 330
        in vec3 pos; uniform mat3 axes; uniform vec3 offset; uniform float scale;
        void main(){gl_Position=vec4(axes*(pos+offset)*scale,1.);}
        """,
            fragment_shader="""#version 330
        uniform float object_id; uniform float wire; uniform float resolution; out vec4 color;
        void main(){
          vec3 n=normalize(cross(dFdx(gl_FragCoord.xyz),dFdy(gl_FragCoord.xyz)));
          n=normalize(vec3(n.xy*resolution,n.z));
          float shade=.5+.43*dot(n,normalize(vec3(.46,-.68,.72)))+.06*n.z;
          color=vec4(shade,object_id,gl_FragCoord.z,wire);
        }""",
        )
        program["resolution"].value = size
        program["scale"].value = 2 / span
        fb = ctx.simple_framebuffer((size, size), components=4, dtype="f4")
        fb.use()
        ctx.enable(gl.DEPTH_TEST)
        batches = []
        for i, (meta, pts, faces, edges) in parts:
            vbo = ctx.buffer(pts)
            solid = ctx.simple_vertex_array(program, vbo, "pos", index_buffer=ctx.buffer(faces))
            wire = (
                ctx.simple_vertex_array(program, vbo, "pos", index_buffer=ctx.buffer(edges))
                if edges.size
                else None
            )
            batches.append((i, tuple(meta["origin"] - center), solid, wire))
        views, overlays = {}, {}
        for view, axes in AXES.items():
            fb.clear()
            program["axes"].write(np.array(axes, dtype="f").T.copy())
            for layer in (0, 1):
                program["wire"].value = float(layer)
                ctx.depth_func = "<=" if layer else "<"
                for i, offset, solid, wire in batches:
                    program["offset"].value = offset
                    program["object_id"].value = float(i)
                    if not layer:
                        solid.render(gl.TRIANGLES)
                    elif wire:
                        wire.render(gl.LINES)
                pixels = np.frombuffer(fb.read(components=4, dtype="f4"), "f").reshape(
                    size, size, 4
                )[::-1]
                if layer:
                    overlays[view] = packed(pixels[:, :, 3].astype("u1"))
                else:
                    views[view] = {
                        "shade": Image.fromarray((pixels[:, :, 0].clip(0, 1) * 255).astype("u1")),
                        "ids": Image.fromarray(pixels[:, :, 1].astype("<u2")),
                        "depth": Image.fromarray(
                            np.rint(pixels[:, :, 2].clip(0, 1) * 65535).astype("<u2")
                        ),
                    }
        return views, overlays
    finally:
        ctx.release()


def native_surface(points, normals, faces, lines):
    """Keep split normals at seams and separate edge endpoints from face vertices."""
    if (
        not faces.size
        or points.shape != normals.shape
        or len(lines) % 2
        or faces.max() >= len(points)
        or not all(np.isfinite(a).all() for a in (points, normals, lines))
    ):
        raise ValueError("Invalid Plasticity surface buffers")
    lo, hi = points.min(0).astype(float), points.max(0).astype(float)
    origin = (lo + hi) / 2
    pts = (np.concatenate((points, lines)) - origin).astype("<f4")
    edges = np.arange(len(points), len(pts), dtype="<u4").reshape(-1, 2)
    smooth = np.concatenate((normals, np.zeros_like(lines)))
    digest = hashlib.blake2b(digest_size=16)
    for array in (pts, faces, edges, smooth):
        digest.update(array.tobytes())
    meta = {
        "origin": origin.tolist(),
        "extent": (hi - lo).tolist(),
        "key": digest.hexdigest(),
        "bytes": pts.nbytes + faces.nbytes + edges.nbytes + smooth.nbytes,
    }
    return (meta, pts, faces, edges), smooth


async def native_geometry(params, target, bodies):
    core = Path(params.args[0]).parent / "native" / "core.js"
    if not core.is_file():
        if not any(b["type"] == "Reference" for b in bodies):
            return {}
        raise RuntimeError("Reference meshes require PlasticityMCP dist/native/core.js")
    process = await asyncio.create_subprocess_exec(
        params.command,
        str(Path(__file__).with_name("reference_mesh.mjs")),
        str(core),
        target,
        stdin=asyncio.subprocess.PIPE,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )
    try:
        output, error = await process.communicate(json.dumps([b["id"] for b in bodies]).encode())
    finally:
        if process.returncode is None:
            process.kill()
            await process.wait()
    if process.returncode:
        raise RuntimeError(
            "Plasticity geometry capture failed: " + error.decode(errors="replace")[:600]
        )
    result = {}
    for body, line in zip(bodies, output.splitlines(), strict=True):
        chunks = json.loads(line)
        uid = body["id"]
        if body["type"] == "Reference":
            raw = b"".join(base64.b64decode(chunk, validate=True) for chunk in chunks)
            if len(raw) != body["triangles"] * 36:
                raise ValueError(f"Reference mesh changed during capture: {uid}")
            result[uid] = np.frombuffer(raw, dtype="<f4").reshape(-1, 3, 3)
        elif chunks is not None:
            result[uid] = native_surface(
                *(
                    np.frombuffer(base64.b64decode(chunk, validate=True), dtype=dtype).reshape(
                        -1, 3
                    )
                    for chunk, dtype in zip(chunks, ("<f4", "<f4", "<u4", "<f4"), strict=True)
                )
            )
    return result


def component_tree(nodes, groups=()):
    # Virtual folder only. Native IDs are integers, reference IDs are prefixed with R.
    bodies, references = [], []
    for node in nodes:
        target = references if node["identity"].startswith("R") else bodies
        target.append(node)
    # Native body IDs and reference IDs overlap. Only bodies follow the CAD tree.
    remaining = {node["identity"]: node for node in bodies}
    folders = {group["id"]: group for group in groups}

    def members(group):
        children = []
        for uid in group.get("groupIds", []):
            folder = folders.pop(uid, None)
            if not folder:
                continue
            nested = members(folder)
            if nested:
                children.append(
                    {
                        "kind": "collection",
                        "identity": f"group:{uid}",
                        "name": folder.get("name") or f"Group {uid}",
                        "visible": folder.get("visible", True),
                        "children": nested,
                    }
                )
        for uid in group.get("bodyIds", []):
            node = remaining.pop(str(uid), None)
            if node:
                children.append(node)
        return children

    bodies = members(folders.pop(0, {}))
    bodies.extend(remaining.values())
    if references:
        bodies.append(
            {
                "name": "Reference Mesh",
                "identity": "plasticity-references",
                "kind": "collection",
                "visible": True,
                "children": references,
            }
        )
    return bodies


def drawing_boxes(parts, objects, center):
    """Projected bounds of drawn solids, including the actual oblique silhouette."""
    axes = np.array([axis for right, up, _ in AXES.values() for axis in (right, up)])
    low = np.full(len(axes), np.inf)
    high = -low
    for index, (meta, pts, _, _) in parts:
        if objects[index - 1].get("bodyType") != "Solid":
            continue
        offset = axes @ (meta["origin"] - center)
        for i, axis in enumerate(axes):
            projected = pts @ axis
            low[i] = min(low[i], projected.min() + offset[i])
            high[i] = max(high[i], projected.max() + offset[i])
    if not np.isfinite(low).all():
        return {}
    size = np.maximum(high - low, 1e-6)
    return {
        view: [low[i], -high[i + 1], size[i], size[i + 1]]
        for i, view in zip(range(0, len(axes), 2), AXES)
    }


async def solid_sheet(call, data, scopes, mode, read_geometry):
    children = []
    objects = []
    chosen = []
    parts = []
    meshes = {}
    review_keys = []
    bounds = []
    if len(data["bodies"]) > 65535:
        raise ValueError("Too many Plasticity bodies")
    included = set(data["ids"])
    visible_bodies = [
        b
        for b in data["bodies"]
        if b["id"] in included or mode == "context" and b.get("visible", True)
    ]
    buffers = await read_geometry(data["windowId"], visible_bodies) if visible_bodies else {}
    with TemporaryDirectory(prefix="visual-mesh-") as directory:
        for i, b in enumerate(data["bodies"], 1):
            uid = b["id"]
            name = f"#{uid} · {b.get('name') or b['type']}"
            visible = b.get("visible", True)
            children.append(
                {
                    "name": name,
                    "id": i,
                    "identity": str(uid),
                    "kind": "MESH",
                    "visible": visible,
                    "reviewable": True,
                }
            )
            obj = {"name": name, "identity": str(uid)}
            if b["type"] == "Reference":
                obj["referenceId"] = int(uid[1:])
            else:
                obj["bodyId"] = uid
                obj["bodyType"] = b["type"]
            objects.append(obj)
            match = uid in included
            if not (match or mode == "context" and visible):
                continue
            normals = None
            if b["type"] == "Reference":
                part = triangle_mesh(buffers.pop(uid))
            elif uid in buffers:
                part, normals = buffers.pop(uid)
            else:
                path = Path(directory) / f"{uid}.stl"
                await call("export_mesh", path=str(path), ids=[uid], angle=8)
                part = mesh(path)
            meta, pts, faces, edges = part
            obj.update(meta)
            # Repeated STL exports can reorder faces and flip facet diagonals.
            # Keep exact mesh keys for transport, but identify CAD reviews by
            # native state and sorted vertices. Reference triangles are authored.
            if b["type"] == "Reference":
                review_keys.append(meta["key"])
            else:
                vertices = hashlib.blake2b(
                    np.unique(pts, axis=0).tobytes(), digest_size=16
                ).hexdigest()
                review_keys.append([uid, meta["origin"], vertices, len(faces)])
            bounds.extend(
                [np.array(meta["origin"]) + sign * np.array(meta["extent"]) / 2 for sign in (-1, 1)]
            )
            if "hide:" + name in scopes:
                continue
            if match:
                chosen.append(i)
            parts.append((i, part))
            meshes[meta["key"]] = {
                "key": meta["key"],
                "position": packed(pts),
                "faces": packed(faces),
                "edges": packed(edges),
            }
            if normals is not None:
                meshes[meta["key"]]["normals"] = packed(normals)
    if bounds:
        lo, hi = np.min(bounds, axis=0), np.max(bounds, axis=0)
    else:
        lo, hi = np.zeros(3), np.ones(3)
    span = max(float((np.abs(np.asarray(list(AXES.values()))) @ (hi - lo)).max()) * 1.18, 1e-5)
    center = (lo + hi) / 2
    views, overlays = rasterize(parts, center, span)
    identity = [
        data["windowId"],
        data.get("history"),
        data["bodies"],
        review_keys,
        chosen,
        scopes,
        mode,
    ]
    version = hashlib.sha256(json.dumps(identity, sort_keys=True).encode()).hexdigest()[:24]
    return {
        "source": "plasticity",
        "windowId": data["windowId"],
        "file": data["title"],
        "scene": "Plasticity",
        "units": "mm",
        "metersPerUnit": 0.001,
        "axes": AXES,
        "span": span,
        "center": center.tolist(),
        "drawingBoxes": drawing_boxes(parts, objects, center),
        "size": 768,
        "mode": mode,
        "scopes": scopes,
        "objects": objects,
        "tree": {
            "kind": "scene",
            "name": "Plasticity",
            "visible": True,
            "children": component_tree(children, data.get("groups", ())),
        },
        "chosen": chosen,
        "drawn": [i for i, _ in parts],
        "views": views,
        "overlays": overlays,
        "meshes": meshes,
        "version": version,
    }
