import * as THREE from "three";

// Mesh coordinates are relative to their own centre. Instance translations
// are rebased at the current view centre before converting to GPU floats.
const vertexShader = `
varying vec3 viewPos;
varying vec3 surfaceNormal;
varying vec3 tag;
void main(){
  vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
  viewPos=p.xyz;
  surfaceNormal=normalMatrix*normal;
  tag=instanceColor;
  gl_Position=projectionMatrix*p;
}`;
const fragmentShader = `
varying vec3 viewPos;
varying vec3 surfaceNormal;
varying vec3 tag;
uniform bool picking;
uniform bool cad;
uniform bool perspective;
uniform bool draft;
// A cool softbox on the left, warm ceiling and a dark right-hand bounce.
vec3 studio(vec3 n){
  vec3 eye=perspective ? normalize(-viewPos) : vec3(0.,0.,1.);
  if(dot(n,eye)<0.) n=-n;
  vec3 r=reflect(-eye,n);
  float key=smoothstep(-.76,1.,dot(n,normalize(vec3(-.9,.36,.5))));
  float band=exp(-7.*pow(abs(r.x+.76),2.)-2.8*pow(abs(r.y-.21),2.));
  float rim=pow(1.-max(0.,dot(n,eye)),3.);
  vec3 c=mix(vec3(.15,.147,.157),vec3(.53,.56,.60),key);
  c+=vec3(.24,.245,.25)*band;
  c+=vec3(.24,.25,.26)*smoothstep(.62,1.,-r.y);
  c+=vec3(.11,.12,.13)*rim;
  float warm=smoothstep(.58,.96,n.y);
  c=mix(c,vec3(.80,.685,.58)+.09*r.z,warm*.92);
  c+=vec3(.22,.16,.10)*smoothstep(.87,1.,r.y);
  // Smooth silhouettes have no topological edge. Fade to ink at grazing angles.
  float facing=dot(n,eye);
  float width=min(.22,1.6*fwidth(facing));
  return mix(vec3(.065),c,smoothstep(0.,max(.001,width),facing));
}
void main(){
  if(picking){gl_FragColor=vec4(tag.xy,0.,1.);return;}
  vec3 n=normalize(cross(dFdx(viewPos),dFdy(viewPos)));
  if(cad){
    if(dot(surfaceNormal,surfaceNormal)>.001) n=normalize(surfaceNormal);
    if(draft){gl_FragColor=vec4(0.,0.,0.,1.);return;}
    vec3 color=studio(n);
    if(tag.z<.5)color=mix(vec3(.13),color,.35);
    if(tag.z>1.5)color=mix(color,vec3(.53,.26,1.),.52);
    gl_FragColor=vec4(color,1.);
    return;
  }
  float light=dot(n,normalize(vec3(-.46,.68,.72)));
  float shade=clamp(.50+.43*light+.06*n.z,0.,1.);
  vec3 color=vec3(.2+shade*.667);
  if(tag.z<.5)color=vec3(.255+.212*shade);
  if(tag.z>1.5)color=mix(color,vec3(1.,.639,0.),.20);
  gl_FragColor=vec4(color,1.);
}`;

// Curved silhouettes need not coincide with CAD edges. Detect discontinuities
// in orthographic depth, rejecting linear depth changes on sloping faces.
function draftPass(renderer) {
  const buffer = new THREE.WebGLRenderTarget(1, 1, {
    depthTexture: new THREE.DepthTexture(1, 1),
  });
  const step = new THREE.Vector2();
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ink: { value: buffer.texture },
      depth: { value: buffer.depthTexture },
      pixel: { value: step },
      delta: { value: 0 },
    },
    vertexShader: `
      varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
      varying vec2 coord;
      uniform sampler2D ink, depth;
      uniform vec2 pixel;
      uniform float delta;
      float jump(vec2 axis,float center){
        float a=texture2D(depth,coord-axis).r-center;
        float b=texture2D(depth,coord+axis).r-center;
        return min(max(a,b),abs(a+b));
      }
      void main(){
        float z=texture2D(depth,coord).r;
        float k=max(jump(vec2(pixel.x,0.),z),jump(vec2(0.,pixel.y),z));
        vec3 line=vec3(.88,.9,.93)*smoothstep(delta,delta*3.,k);
        gl_FragColor=vec4(max(vec3(.149,.149,.161),max(line,texture2D(ink,coord).rgb)),1.);
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  return (scene, camera, width, height) => {
    buffer.setSize(width, height);
    step.set(1 / width, 1 / height);
    material.uniforms.delta.value = Math.max(
      1e-6,
      (camera.right - camera.left) / (width * camera.far),
    );
    renderer.setRenderTarget(buffer);
    try {
      renderer.render(scene, camera);
    } finally {
      renderer.setRenderTarget(null);
    }
    renderer.render(quad, camera);
  };
}

async function unpack(text, Type) {
  const raw = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
  const stream = new Blob([raw])
    .stream()
    .pipeThrough(new DecompressionStream("deflate"));
  return new Type(await new Response(stream).arrayBuffer());
}

async function decode(item) {
  const [points, faces, edges, normals] = await Promise.all([
    unpack(item.position, Float32Array),
    unpack(item.faces, Uint32Array),
    unpack(item.edges, Uint32Array),
    item.normals && unpack(item.normals, Float32Array),
  ]);
  const position = new THREE.BufferAttribute(points, 3);
  function indexed(array) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", position);
    g.setIndex(new THREE.BufferAttribute(array, 1));
    return g;
  }
  const solid = indexed(faces);
  if (normals)
    solid.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  return {
    solid,
    nativeEdges: !!normals,
    wire: indexed(edges),
    bytes:
      points.byteLength +
      faces.byteLength +
      edges.byteLength +
      (normals?.byteLength ?? 0),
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
  const renderDraft = draftPass(renderer);
  const fill = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    side: THREE.DoubleSide,
    uniforms: {
      picking: { value: false },
      cad: { value: false },
      perspective: { value: false },
      draft: { value: false },
    },
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const stroke = new THREE.LineBasicMaterial({ color: 0xff9900 });
  const ink = new THREE.LineBasicMaterial({ color: 0x101015 });
  const purple = new THREE.LineBasicMaterial({ color: 0xb995ff });
  const visibleEdge = new THREE.LineBasicMaterial({
    color: new THREE.Color(0.89, 0.9, 0.92),
    depthWrite: false,
  });
  const hiddenEdge = new THREE.LineDashedMaterial({
    color: new THREE.Color(0.44, 0.48, 0.54),
    depthFunc: THREE.GreaterDepth,
    depthWrite: false,
    dashSize: 5,
    gapSize: 4,
  });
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
    entry.dashes?.dispose();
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
    fill.uniforms.cad.value = sheet.source === "plasticity";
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
    fill.uniforms.perspective.value = !!b.perspective;
    fill.uniforms.draft.value = !!b.draft;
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
      if (b.draft && p.bodyType !== "Solid") continue;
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
      groups.get(p.key).push({ id: p.id, pos, pixels: priority });
    }
    wanted.set(view, visible);
    if (missing) {
      queueMicrotask(pump);
      return null;
    }
    scene.clear();
    let lineCount = 0;
    function addLine(geometry, material, pos, order) {
      const line = (lines[lineCount++] ??= new THREE.LineSegments(
        geometry,
        material,
      ));
      line.geometry = geometry;
      line.material = material;
      line.renderOrder = order;
      line.position.fromArray(pos);
      line.frustumCulled = false;
      scene.add(line);
      return line;
    }
    hiddenEdge.scale = scale;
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
      items.forEach(({ id, pos, pixels }, i) => {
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
        if (b.draft) {
          // Small parts still write depth and keep their silhouettes. A full
          // hidden dash needs nine screen pixels to be distinguishable.
          if (pixels < 3) return;
          if (b.hidden && pixels >= 9 && geo.wire.index.count) {
            if (!geo.dashes) {
              geo.dashes = geo.wire.toNonIndexed();
              const extra = geo.wire.index.count * 16;
              geo.bytes += extra;
              used += extra;
            }
            const dash = addLine(geo.dashes, hiddenEdge, pos, 1);
            if (!geo.dashes.hasAttribute("lineDistance"))
              dash.computeLineDistances();
          }
          addLine(geo.wire, visibleEdge, pos, 2);
        } else if (selected || geo.nativeEdges) {
          const material = !selected
            ? ink
            : fill.uniforms.cad.value
              ? purple
              : stroke;
          addLine(geo.wire, material, pos, 1);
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
    if (b.draft) renderDraft(scene, camera, width, height);
    else renderer.render(scene, camera);
    ctx.drawImage(canvas, 0, 0, b.w, b.h);
    if (!b.draft) ids[view] = { b, selection: new Set(selection) };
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
