"""Executed only in Blender by the stock add-on. No RNA writes or operators."""

import base64
import hashlib
import json
import os
import zlib

import bpy
import gpu
import numpy as np
from gpu_extras.batch import batch_for_shader
from mathutils import Matrix

# Supplied as Python data literals by review.py.
ARGS = globals()["ARGS"]
AXES = globals()["AXES"]


def geometry(obj, shader):
    mesh = obj.to_mesh()
    try:
        if not mesh or not mesh.polygons:
            return
        points = np.empty(len(mesh.vertices) * 3, "f")
        mesh.vertices.foreach_get("co", points)
        mat = np.array(obj.matrix_world, dtype="f")
        points = points.reshape(-1, 3) @ mat[:3, :3].T
        faces = np.empty(len(mesh.loop_triangles) * 3, "i")
        mesh.loop_triangles.foreach_get("vertices", faces)
        if faces.size:
            edges = np.empty(len(mesh.edges) * 2, "i")
            mesh.edges.foreach_get("vertices", edges)
            # Local coordinates retain detail for small parts far from the origin.
            lo, hi = points.min(axis=0), points.max(axis=0)
            mid = (hi + lo) * 0.5
            local = np.ascontiguousarray(points - mid, dtype="<f4")
            fingerprint = hashlib.blake2b(digest_size=16)
            for values in (local, faces, edges):
                fingerprint.update(values)
            key = fingerprint.hexdigest()
            if shader is None:
                return {
                    "key": key,
                    "position": packed(local),
                    "faces": packed(faces),
                    "edges": packed(edges),
                }
            offset = mat[:3, 3].astype("d")
            meta = {
                "key": key,
                "origin": (mid + offset).tolist(),
                "extent": (hi - lo).tolist(),
                "bytes": local.nbytes + faces.nbytes + edges.nbytes,
            }
            points += mat[:3, 3]
            batch = batch_for_shader(shader, "TRIS", {"pos": points}, indices=faces.reshape(-1, 3))
            lines = batch_for_shader(shader, "LINES", {"pos": points}, indices=edges.reshape(-1, 2))
            return (batch, lines), lo + offset, hi + offset, meta
    finally:
        obj.to_mesh_clear()


def make_shader():
    info = gpu.types.GPUShaderCreateInfo()
    info.push_constant("MAT4", "project")
    info.push_constant("FLOAT", "object_id")
    info.push_constant("FLOAT", "layer")
    info.vertex_in(0, "VEC3", "pos")
    interface = gpu.types.GPUStageInterfaceInfo("review_geometry")
    interface.smooth("VEC3", "camera_pos")
    info.vertex_out(interface)
    info.fragment_out(0, "VEC4", "pixel")
    info.vertex_source("""
    void main() {
        gl_Position = project * vec4(pos, 1.0);
        camera_pos = gl_Position.xyz;
        if (layer > 0.0) gl_Position.z -= 0.002;
    }""")
    info.fragment_source("""
    void main() {
        vec3 n = normalize(cross(dFdx(camera_pos), dFdy(camera_pos)));
        float light = dot(n, normalize(vec3(0.46, -0.68, 0.72)));
        float shade = 0.50 + 0.43 * light + 0.06 * n.z;
        pixel = vec4(shade, object_id, 0.5 + 0.5 * camera_pos.z, layer);
    }""")
    return gpu.shader.create_from_info(info)


def packed(array):
    return base64.b64encode(zlib.compress(array.tobytes(), 2)).decode()


def mesh_overlay(surface, wire):
    # Keep the overlay on the visible object's side of every boundary.
    ids = surface[:, :, 1]
    layers = wire[:, :, 3]
    owner = wire[:, :, 1]
    edges = (layers == 1) & (owner == ids)
    border = np.zeros_like(edges)
    for axis in (0, 1):
        for direction in (-1, 1):
            border |= np.roll(ids, direction, axis) != ids
    return packed(np.where(border, 2, edges).astype("u1"))


def draw(shader, batches, center, span, size):
    state = gpu.state
    before = state.depth_test_get(), state.depth_mask_get(), state.blend_get()
    previous_viewport = state.viewport_get()
    dimensions = (size, size)
    color = gpu.types.GPUTexture(dimensions, format="RGBA32F")
    depth = gpu.types.GPUTexture(dimensions, format="DEPTH_COMPONENT32F")
    fb = gpu.types.GPUFrameBuffer(color_slots=(color,), depth_slot=depth)
    views, overlays = {}, {}
    try:
        with fb.bind():
            fb.viewport_set(0, 0, size, size)
            state.blend_set("NONE")
            state.depth_mask_set(True)
            state.depth_test_set("LESS")
            for name, axes in AXES.items():
                state.depth_mask_set(True)
                fb.clear(color=(0, 0, 0, 0), depth=1.0)
                matrix = Matrix(axes).to_4x4() @ Matrix.Translation(-center)
                projection = Matrix.Diagonal((2 / span, 2 / span, 2 / span, 1.0)) @ matrix
                shader.bind()
                shader.uniform_float("project", projection)
                shader.uniform_float("layer", 0.0)
                for index, parts in batches:
                    shader.uniform_float("object_id", float(index))
                    parts[0].draw(shader)
                pixels = np.asarray(fb.read_color(0, 0, size, size, 4, 0, "FLOAT")).reshape(
                    size, size, 4
                )[::-1]
                views[name] = {
                    "shade": packed((pixels[:, :, 0].clip(0, 1) * 255).astype("u1")),
                    "ids": packed(pixels[:, :, 1].astype("<u2")),
                    "depth": packed(np.rint(pixels[:, :, 2].clip(0, 1) * 65535).astype("<u2")),
                }
                state.depth_mask_set(False)
                shader.uniform_float("layer", 1.0)
                for index, parts in batches:
                    shader.uniform_float("object_id", float(index))
                    parts[1].draw(shader)
                wire = np.asarray(fb.read_color(0, 0, size, size, 4, 0, "FLOAT")).reshape(
                    size, size, 4
                )[::-1]
                overlays[name] = mesh_overlay(pixels, wire)
    finally:
        state.depth_test_set(before[0])
        state.depth_mask_set(before[1])
        state.blend_set(before[2])
        state.viewport_set(*previous_viewport)
    return views, overlays


GEOMETRY = {"MESH", "CURVE", "SURFACE", "FONT", "META"}


def scene_tree(root, visible, nodes, layer):
    """Mirror direct collection links. Picking IDs always refer to the geometry pass."""
    ids = {node["name"]: index for index, node in enumerate(nodes, 1)}

    def collection_row(collection):
        children = [collection_row(child) for child in collection.children]
        objects = {}
        linked = sorted(collection.objects, key=lambda obj: obj.name.casefold())
        for obj in linked:
            objects[obj.name] = {
                "name": obj.name,
                "identity": str(obj.session_uid),
                "kind": obj.type,
                "visible": obj.name in visible,
                "reviewable": obj.type in GEOMETRY and obj.name in layer.objects,
                "id": ids.get(obj.name),
            }
        for obj in linked:
            row = objects[obj.name]
            parent = obj.parent
            if parent and parent.name in objects:
                objects[parent.name].setdefault("children", []).append(row)
            else:
                children.append(row)
        return {
            "name": "Scene Collection" if collection == root else collection.name,
            "identity": str(collection.session_uid),
            "kind": "scene" if collection == root else "collection",
            "children": children,
        }

    return collection_row(root)


def capture():
    ctx = bpy.context
    scene = ctx.scene
    graph = ctx.evaluated_depsgraph_get()
    shader = make_shader()
    nodes, batches, bounds, chosen = [], [], [], []
    collections = scene.collection.children_recursive
    memberships = {}
    for collection in collections:
        for member in collection.all_objects:
            memberships.setdefault(member.name, []).append(collection.name)
    hidden = {s[5:] for s in ARGS["scopes"] if s.startswith("hide:")}
    revealed = {s[5:] for s in ARGS["scopes"] if s.startswith("show:")}
    scopes = {s for s in ARGS["scopes"] if not s.startswith(("hide:", "show:"))}
    original = {o.name for o in scene.objects if o.visible_get(view_layer=ctx.view_layer)}
    visible = [
        o
        for o in scene.objects
        if o.name in original or (o.name in revealed and o.name in ctx.view_layer.objects)
    ]
    available = {"object:" + o.name for o in visible} | {
        "parent:" + o.parent.name for o in scene.objects if o.parent
    }
    available.update("collection:" + c.name for c in collections)
    if scopes - available:
        raise ValueError("对象或集合已不可用，请重置范围 " + str(scopes - available))
    for obj in visible:
        groups = memberships.get(obj.name, [])
        parents = []
        parent = obj.parent
        while parent:
            parents.append(parent.name)
            parent = parent.parent
        match = not scopes or "object:" + obj.name in scopes
        match |= any("collection:" + c in scopes for c in groups)
        match |= any("parent:" + p in scopes for p in parents + [obj.name])
        if obj.type not in GEOMETRY:
            continue
        result = geometry(obj.evaluated_get(graph), shader)
        if not result:
            continue
        batch, lo, hi, meta = result
        nodes.append(
            {
                "identity": str(obj.session_uid),
                "name": obj.name,
                "groups": groups,
                "parents": parents,
                **meta,
            }
        )
        index = len(nodes)
        if match and obj.name not in hidden:
            chosen.append(index)
        if match or ARGS["mode"] == "context":
            if obj.name not in hidden:
                batches.append((index, batch))
            bounds.extend([lo, hi])
    if not bounds:
        raise ValueError("范围内没有可见几何体，请重置范围或检查视图层")
    if len(nodes) > 65535:
        raise ValueError("对象数量超过 65535")
    lo, hi = np.min(bounds, axis=0), np.max(bounds, axis=0)
    # Include the depth axis so all eight corners fit even in the isometric pass.
    projected = np.abs(np.asarray(list(AXES.values()))) @ (hi - lo)
    span = max(float(projected.max()) * 1.18, 0.00001)
    center = (hi + lo) / 2
    views, overlays = draw(shader, batches, center, span, ARGS["size"])
    return {
        "file": bpy.data.filepath,
        "scene": scene.name,
        "process": os.getpid(),
        "sceneId": scene.session_uid,
        "frame": scene.frame_current,
        "layer": ctx.view_layer.name,
        "units": scene.unit_settings.system,
        "metersPerUnit": scene.unit_settings.scale_length,
        "center": center.tolist(),
        "span": span,
        "axes": AXES,
        "objects": nodes,
        "tree": scene_tree(scene.collection, original, nodes, ctx.view_layer),
        "chosen": chosen,
        "drawn": [index for index, _ in batches],
        "views": views,
        "overlays": overlays,
    }


def mesh_detail(requests):
    graph = bpy.context.evaluated_depsgraph_get()
    results = []
    for item in requests:
        obj = bpy.context.scene.objects.get(item["name"])
        detail = geometry(obj.evaluated_get(graph), None) if obj and obj.type in GEOMETRY else None
        if not detail or detail["key"] != item["key"]:
            raise ValueError("组件几何已过期，请刷新")
        results.append(detail)
    return results


print(
    "\nBV_RESULT="
    + json.dumps(
        mesh_detail(ARGS["detail"]) if "detail" in ARGS else capture(),
        ensure_ascii=True,
        allow_nan=False,
    )
)
