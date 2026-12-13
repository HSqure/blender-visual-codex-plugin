import * as THREE from "three";

// Mesh coordinates are relative to their own centre. Instance translations
// are rebased at the current view centre before converting to GPU floats.
const vertexShader = `
varying vec3 viewPos;
varying vec3 tag;
void main(){
  vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
  viewPos=p.xyz;
  tag=instanceColor;
  gl_Position=projectionMatrix*p;
}`;
const fragmentShader = `
varying vec3 viewPos;
varying vec3 tag;
uniform bool picking;
void main(){
  if(picking){gl_FragColor=vec4(tag.xy,0.,1.);return;}
  vec3 n=normalize(cross(dFdx(viewPos),dFdy(viewPos)));
  float light=dot(n,normalize(vec3(-.46,.68,.72)));
  float shade=clamp(.50+.43*light+.06*n.z,0.,1.);
  vec3 color=vec3(.2+shade*.667);
  if(tag.z<.5)color=vec3(.255+.212*shade);
  if(tag.z>1.5)color=mix(color,vec3(1.,.639,0.),.20);
  gl_FragColor=vec4(color,1.);
}`;

async function unpack(text, Type) {
  const raw = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
  const stream = new Blob([raw])
    .stream()
    .pipeThrough(new DecompressionStream("deflate"));
  return new Type(await new Response(stream).arrayBuffer());
}

async function decode(item) {
  const [points, faces, edges] = await Promise.all([
    unpack(item.position, Float32Array),
    unpack(item.faces, Uint32Array),
    unpack(item.edges, Uint32Array),
  ]);
  const position = new THREE.BufferAttribute(points, 3);
  function indexed(array) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", position);
    g.setIndex(new THREE.BufferAttribute(array, 1));
    return g;
  }
  return {
    solid: indexed(faces),
    wire: indexed(edges),
    bytes: points.byteLength + faces.byteLength + edges.byteLength,
  };
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mib = 1024 * 1024;

export function geometryViewer(fetchBatch, redraw, report) {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0, 0);
  const scene = new THREE.Scene();
  const fill = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    side: THREE.DoubleSide,
    uniforms: { picking: { value: false } },
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const stroke = new THREE.LineBasicMaterial({ color: 0xff9900 });
  const cameras = {},
    ids = {},
    cache = new Map(),
    instances = new Map(),
    lines = [];
  const target = new THREE.WebGLRenderTarget(1, 1, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  });
  const matrix = new THREE.Matrix4(),
    tag = new THREE.Color();
  let data,
    parts = [],
    chosen,
    loading = false,
    failed = false,
    used = 0;
  const wanted = new Map();

  function release(key) {
    const entry = cache.get(key);
    entry.solid.dispose();
    entry.wire.dispose();
    used -= entry.bytes;
    cache.delete(key);
    const batch = instances.get(key);
    if (batch) {
      batch.dispose();
      instances.delete(key);
    }
  }
  function reset(sheet) {
    data = sheet;
    failed = false;
    wanted.clear();
    chosen = new Set(sheet.chosen);
    for (const view in sheet.axes) {
      cameras[view] = {
        ortho: new THREE.OrthographicCamera(),
        perspective: new THREE.PerspectiveCamera(),
      };
      delete ids[view];
    }
    parts = sheet.drawn.map((id) => ({ ...sheet.objects[id - 1], id }));
    const keys = new Set(parts.map((p) => p.key));
    for (const key of cache.keys()) if (!keys.has(key)) release(key);
    scene.clear();
    lines.length = 0;
  }

  async function pump() {
    if (loading || failed) return;
    const epoch = data;
    const queue = new Map();
    for (const list of wanted.values())
      for (const part of list) {
        if (!cache.has(part.key)) queue.set(part.key, part);
      }
    if (!queue.size) return;
    const batch = [];
    let bytes = 0;
    for (const part of [...queue.values()].sort(
      (a, b) => b.priority - a.priority,
    )) {
      if (batch.length === 64 || (batch.length && bytes + part.bytes > 8 * mib))
        break;
      batch.push({ name: part.name, key: part.key });
      bytes += part.bytes;
    }
    loading = true;
    try {
      const items = epoch.meshes
        ? batch.map(({ key }) => epoch.meshes[key])
        : await fetchBatch(batch);
      for (const item of items) {
        if (epoch !== data) break;
        const entry = await decode(item);
        if (epoch !== data) {
          entry.solid.dispose();
          entry.wire.dispose();
          break;
        }
        cache.set(item.key, entry);
        used += entry.bytes;
      }
      if (used > 192 * mib) {
        const keep = new Set([...wanted.values()].flat().map((p) => p.key));
        for (const key of cache.keys()) {
          if (used <= 160 * mib) break;
          if (!keep.has(key)) release(key);
        }
      }
    } catch (error) {
      if (data === epoch) {
        failed = error;
        report(error.message);
      }
    } finally {
      loading = false;
      if (!failed) requestAnimationFrame(redraw);
    }
  }

  function prepare(view, b, selection) {
    const { w, h, size, left, top } = b;
    const [right, up, away] = data.axes[view];
    const absRight = right.map(Math.abs),
      absUp = up.map(Math.abs);
    const absAway = away.map(Math.abs);
    const scale = size / data.span;
    const offsetX = (w / 2 - left - size / 2) / scale,
      offsetY = (top + size / 2 - h / 2) / scale;
    const center = data.center.map(
      (c, i) => c + right[i] * offsetX + up[i] * offsetY,
    );
    const distance = b.distance;
    const camera = b.perspective
      ? cameras[view].perspective
      : cameras[view].ortho;
    if (b.perspective) {
      camera.fov = THREE.MathUtils.radToDeg(
        2 * Math.atan(h / (2 * scale * distance)),
      );
      camera.aspect = w / h;
      camera.near = distance * 0.1;
    } else {
      camera.left = -w / (2 * scale);
      camera.right = -camera.left;
      camera.top = h / (2 * scale);
      camera.bottom = -camera.top;
      camera.near = 0;
    }
    camera.far = distance * 2;
    camera.position.fromArray(away).multiplyScalar(-distance);
    camera.up.fromArray(up);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();

    const groups = new Map(),
      visible = [];
    let missing = false;
    for (const p of parts) {
      const pos = p.origin.map((v, i) => v - center[i]);
      const halfDepth = b.perspective ? dot(p.extent, absAway) / 2 : 0;
      const depth = b.perspective ? dot(pos, away) : 0;
      const farScale = 1 + (depth + halfDepth) / distance;
      const width = dot(p.extent, absRight) * scale;
      const height = dot(p.extent, absUp) * scale;
      if (
        Math.abs(dot(pos, right)) * scale > (width + w * farScale) / 2 + 2 ||
        Math.abs(dot(pos, up)) * scale > (height + h * farScale) / 2 + 2
      )
        continue;
      const priority =
        Math.max(width, height) / (1 + (depth - halfDepth) / distance);
      if (priority < 0.75 && !selection.has(p.id)) continue;
      visible.push({
        name: p.name,
        key: p.key,
        bytes: p.bytes,
        priority: selection.has(p.id) ? Infinity : priority,
      });
      if (!cache.has(p.key)) {
        missing = true;
        continue;
      }
      if (!groups.has(p.key)) groups.set(p.key, []);
      groups.get(p.key).push({ id: p.id, pos });
    }
    wanted.set(view, visible);
    if (missing) {
      queueMicrotask(pump);
      return null;
    }
    scene.clear();
    let lineCount = 0;
    for (const [key, items] of groups) {
      const geo = cache.get(key);
      let mesh = instances.get(key);
      if (!mesh || mesh.instanceMatrix.count < items.length) {
        mesh?.dispose();
        mesh = new THREE.InstancedMesh(geo.solid, fill, items.length);
        mesh.frustumCulled = false;
        instances.set(key, mesh);
      }
      mesh.count = items.length;
      items.forEach(({ id, pos }, i) => {
        const selected = selection.has(id);
        mesh.setMatrixAt(i, matrix.makeTranslation(...pos));
        mesh.setColorAt(
          i,
          tag.setRGB(
            (id & 255) / 255,
            (id >> 8) / 255,
            selected ? 2 : chosen.has(id) ? 1 : 0,
          ),
        );
        if (selected) {
          const line = (lines[lineCount] ??= new THREE.LineSegments(
            geo.wire,
            stroke,
          ));
          line.geometry = geo.wire;
          line.renderOrder = 1;
          line.position.fromArray(pos);
          line.frustumCulled = false;
          lineCount++;
          scene.add(line);
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      scene.add(mesh);
    }
    return camera;
  }
  function render(view, b, selection, ctx) {
    delete ids[view];
    if (!data || failed || !b.w || !b.h) return false;
    const camera = prepare(view, b, selection);
    if (!camera) return false;
    const ratio = Math.min(
      Math.max(1.5, devicePixelRatio),
      Math.sqrt(5000000 / (b.w * b.h)),
    );
    const width = Math.ceil(b.w * ratio),
      height = Math.ceil(b.h * ratio);
    const canvas = renderer.domElement;
    if (canvas.width !== width || canvas.height !== height)
      renderer.setSize(width, height, false);
    renderer.render(scene, camera);
    ctx.drawImage(canvas, 0, 0, b.w, b.h);
    ids[view] = { b, selection: new Set(selection) };
    return true;
  }
  // Render IDs without blending or MSAA on demand, never sample the old sheet
  // for subpixel parts that have become visible since zooming.
  function hits(view, coords) {
    const frame = ids[view];
    if (!frame) return null;
    const { w, h, size, left, top } = frame.b;
    if (!frame.buffer) {
      const camera = prepare(view, frame.b, frame.selection);
      if (!camera) return null;
      for (const line of lines) line.visible = false;
      fill.uniforms.picking.value = true;
      target.setSize(w, h);
      renderer.setRenderTarget(target);
      try {
        renderer.render(scene, camera);
        frame.buffer = new Uint8Array(w * h * 4);
        renderer.readRenderTargetPixels(target, 0, 0, w, h, frame.buffer);
      } finally {
        renderer.setRenderTarget(null);
        fill.uniforms.picking.value = false;
        for (const line of lines) line.visible = true;
      }
    }
    const [x, y, a = x, b = y] = coords;
    const x0 = Math.max(0, Math.floor(left + size * Math.min(x, a))),
      x1 = Math.min(w - 1, Math.floor(left + size * Math.max(x, a)));
    const y0 = Math.max(0, Math.floor(top + size * Math.min(y, b))),
      y1 = Math.min(h - 1, Math.floor(top + size * Math.max(y, b)));
    const found = new Set();
    for (let v = y0; v <= y1; v++)
      for (let u = x0; u <= x1; u++) {
        const i = ((h - v - 1) * w + u) * 4;
        const id = frame.buffer[i] + 256 * frame.buffer[i + 1];
        if (id) found.add(id);
      }
    return found;
  }
  async function settle() {
    // Only wait for currently visible geometry. A late edit can invalidate a mesh key.
    while (
      !failed &&
      (loading ||
        [...wanted.values()].some((list) =>
          list.some((p) => !cache.has(p.key)),
        ))
    ) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    if (failed) throw failed;
    redraw();
  }
  return { reset, render, hits, settle };
}
