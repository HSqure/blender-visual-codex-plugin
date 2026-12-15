"use strict";
const $ = (id) => document.getElementById(id);
const translations = new Map([
  ["正交", "Orthographic"],
  ["透视", "Perspective"],
  [
    "透视模式 · 切回正交以添加批注",
    "Perspective · Switch to orthographic to annotate",
  ],
  ["已过期", "Expired"],
  ["工程线稿", "Drawing"],
  ["轴测图", "Isometric view"],
  ["调整列表宽度", "Resize component list"],
  ["隐藏线", "Hidden lines"],
  ["轴测", "Isometric"],
  ["实体", "Solids"],
  ["全部可见实体", "All visible solids"],
  ["自动刷新", "Auto refresh"],
  ["复位全部", "Reset views"],
  [
    "已连接 · 滚轮缩放 · 拖动平移 · F 聚焦",
    "Connected · Scroll to zoom · Drag to pan · F to frame",
  ],
  [
    "已连接 · 当前范围没有可见实体",
    "Connected · No visible solids in this scope",
  ],
  ["正在生成原生线稿…", "Generating native drawing…"],
  [
    "快速预览 · 正在生成原生线稿…",
    "Quick preview · Generating native drawing…",
  ],
  ["正在加载原生线稿", "Loading native drawing"],
  [
    "原生线稿暂不可用，已保留预览 · 点击刷新重试",
    "Native drawing unavailable. Preview retained · Refresh to retry",
  ],
  [
    "无法生成原生线稿 · 点击刷新重试",
    "Native drawing unavailable · Refresh to retry",
  ],
  ["模型已更改，等待更新", "Model changed · Waiting for an update"],
  [
    "请重启 Codex 以加载新版线稿服务",
    "Restart Codex to load the updated drawing service",
  ],
  ["预览", "Preview"],
  ["正在读取 Plasticity…", "Reading Plasticity…"],
  [
    "Plasticity 正在操作，等待完成…",
    "Waiting for Plasticity to finish the operation…",
  ],
  ["四视图 · Blender Visual", "Four Views · Blender Visual"],
  ["四视图", "Four Views"],
  ["重新读取场景", "Reload the current scene"],
  ["刷新", "Refresh"],
  ["顶视图", "Top view"],
  ["正视图", "Front view"],
  ["右视图", "Right view"],
  ["顶视", "Top"],
  ["正视", "Front"],
  ["右视", "Right"],
  ["折叠全部集合", "Collapse all collections"],
  ["展开全部集合", "Expand all collections"],
  ["搜索集合或对象", "Search collections or objects"],
  ["搜索", "Search"],
  ["恢复全部可见组件和默认取景", "Restore visibility and framing"],
  ["全部", "All"],
  ["隔离选中", "Isolate Selected"],
  ["高亮选中", "Highlight Selected"],
  ["场景层级", "Scene hierarchy"],
  ["局部标记", "Annotations"],
  ["清空", "Clear"],
  [
    "单击拾取，拖框多选，Shift 加选，Ctrl 减选",
    "Click to pick, drag to box select, Shift to add, Ctrl to subtract",
  ],
  ["拾取", "Select"],
  ["绘制局部批注框", "Draw an annotation box"],
  ["框注", "Box"],
  ["标点", "Pin"],
  ["缩小", "Zoom out"],
  ["恢复比例", "Reset zoom"],
  ["放大", "Zoom in"],
  ["复制审阅引用", "Copy reference"],
  ["附加到对话", "Attach to chat"],
  [
    "单击选中 · 拖框多选 · Shift 加选 · Ctrl 减选 · 滚轮缩放 · 右键平移 · F 定位选中",
    "Click to select · Drag to box select · Shift add · Ctrl subtract · Scroll to zoom · Right-drag to pan · F to frame",
  ],
  ["宿主响应超时", "Host timed out"],
  ["Blender 请求失败", "Blender request failed"],
  ["网格图层尺寸异常", "Invalid mesh layer size"],
  [" · 仅显示场景信息", " · Scene info only"],
  ["隐藏 ", "Hide "],
  ["显示 ", "Show "],
  ["无匹配项", "No matches"],
  ["补充设计意图", "Describe the change"],
  ["删除标记", "Remove annotation"],
  ["正在读取 Blender…", "Reading Blender scene…"],
  ["未保存", "Unsaved"],
  [
    "截图版本已变，已清除旧标记",
    "Scene changed. Previous annotations cleared.",
  ],
  ["放大此视图", "Maximize view"],
  ["恢复四视图", "Restore all views"],
  ["每次最多 24 个标记", "Up to 24 annotations per review"],
  ["正在核对截图版本…", "Checking snapshot…"],
  [
    "请用 Blender Visual 的 read_review 读取审阅 ",
    "Use Blender Visual’s read_review to open review ",
  ],
  ["已附加至下一条消息 · ", "Attached to the next message · "],
  ["已复制，请粘贴到 Codex · ", "Copied. Paste into Codex · "],
  ["本地审阅", "Local review"],
  ["图像预览", "Image preview"],
  [
    "截图已过期，请刷新并重新标记",
    "Snapshot expired. Refresh and annotate again.",
  ],
  ["组件几何已过期，请刷新", "Geometry changed. Refresh the views."],
  [
    "范围内没有可见几何体，请重置范围或检查视图层",
    "No visible geometry. Reset the scope or check the view layer.",
  ],
  [
    "对象或集合已不可用，请重置范围",
    "Object or collection unavailable. Reset the scope.",
  ],
  ["对象数量超过 65535", "More than 65,535 objects"],
  ["无效的审阅编号", "Invalid review ID"],
  ["Blender 连接中断", "Blender disconnected"],
  ["Blender 响应过大", "Blender response too large"],
  ["Blender 执行失败", "Blender execution failed"],
  ["坐标需要在 0–1 之间", "Coordinates must be between 0 and 1"],
  [
    "Blender 未返回采集结果，请检查插件连接和控制台日志",
    "No capture returned. Check the Blender connection and console.",
  ],
  ["无效的组件请求", "Invalid component request"],
  ["无效的显示模式或尺寸", "Invalid display mode or size"],
  ["请使用启动时提供的完整链接", "Use the complete viewer URL from startup"],
  ["无效的请求长度", "Invalid request length"],
]);
let english = !navigator.language.toLowerCase().startsWith("zh");
const languageKey = "blender-visual.language";
try {
  const saved = localStorage.getItem(languageKey);
  if (saved) english = saved === "en";
} catch {
  // Embedded hosts may block storage. Keep the choice for this session.
}
const t = (key) => (english ? (translations.get(key) ?? key) : key);

// Bind only the initial template. Scene names and user notes are never translated.
const labels = [];
for (const el of document.querySelectorAll(
  "title, header *, main *, footer *, section, aside *, #divider",
)) {
  for (const node of el.childNodes) {
    if (node.nodeType !== Node.TEXT_NODE) continue;
    const original = node.data,
      key = original.trim();
    if (translations.has(key))
      labels.push(() => {
        node.data = original.replace(key, t(key));
      });
  }
  for (const attr of ["title", "placeholder", "aria-label"]) {
    const key = el.getAttribute(attr);
    if (translations.has(key)) labels.push(() => el.setAttribute(attr, t(key)));
  }
}
function localizeTemplate() {
  document.documentElement.lang = english ? "en" : "zh-CN";
  $("language").textContent = english ? "中文" : "EN";
  $("language").title = english ? "切换到中文" : "Switch to English";
  labels.forEach((apply) => apply());
}
localizeTemplate();
const views = {
  top: ["顶视", "X Y"],
  isometric: ["轴测", "ISO"],
  front: ["正视", "X Z"],
  right: ["右视", "Y Z"],
};
const local = parent === window;
const [token] = location.hash.slice(1).split("&");
const pending = new Map();
let geometry,
  perspective = false,
  retryGeometry = false;
let serial = 0,
  sheet,
  rev = "",
  busy = false,
  ready = false,
  canAttach = false;
let scopes = [],
  mode = "isolate",
  tool = "pick",
  activeView = "front",
  marks = [],
  selected = new Set(),
  drag;
const frames = {},
  canvases = {},
  pan = {};
const hint =
  "单击选中 · 拖框多选 · Shift 加选 · Ctrl 减选 · 滚轮缩放 · 右键平移 · F 定位选中";
let lastStatus = { text: hint, error: false };
function status(text, error = false, suffix = "") {
  lastStatus = { text, error, suffix };
  let message = t(text);
  if (english && error && message === text) {
    // MCP may wrap a Blender error in a tool-specific prefix.
    for (const [source, target] of translations) {
      if (source.length >= 6 && text.includes(source)) {
        message = text.replace(source, target);
        break;
      }
    }
  }
  $("info").textContent = message + suffix;
  $("info").classList.toggle("error", error);
}
function notify(method, params = {}) {
  parent.postMessage({ jsonrpc: "2.0", method, params }, "*");
}
function rpc(method, params) {
  const id = ++serial;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(Error(t("宿主响应超时")));
    }, 50000);
    pending.set(id, (reply) => {
      clearTimeout(timer);
      if (reply.error) reject(Error(reply.error.message));
      else resolve(reply.result);
    });
    parent.postMessage({ jsonrpc: "2.0", id, method, params }, "*");
  });
}
async function call(name, args = {}) {
  if (local) {
    const response = await fetch("/" + name, {
      method: "POST",
      body: JSON.stringify(args),
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
    });
    const data = await response.json();
    if (!response.ok) throw Error(data.error);
    return { structuredContent: data };
  }
  const result = await rpc("tools/call", { name, arguments: args });
  const text = result?.content?.find((item) => item.type === "text")?.text;
  if (result?.isError) throw Error(text || t("Blender 请求失败"));
  const field = {
    sheet_capture: "sheet",
    sheet_revision: "revision",
    plasticity_capture: "revision",
    save_review: "reference",
    geometry: "items",
  }[name];
  let data = [result?.structuredContent, result?._meta, result].find(
    (value) => value?.[field] != null,
  );
  if (!data && text) {
    try {
      data = JSON.parse(text);
    } catch {
      throw Error(text.slice(0, 180));
    }
  }
  if (data?.[field] == null)
    throw Error(
      english
        ? "Missing " + field + ". Refresh the viewer."
        : "宿主未返回 " + field + "，请点击刷新",
    );
  return { ...result, structuredContent: data };
}
async function fetchGeometry(items) {
  if (!isCAD() || local)
    return (await call("geometry", { items })).structuredContent.items;
  const current = sheet;
  const meshes = [];
  for (const item of items) {
    let text = "";
    for (;;) {
      const { structuredContent: chunk } = await call("geometry", {
        source: "plasticity",
        items: [item],
        offset: text.length,
      });
      if (sheet !== current) return [];
      const part = chunk.items[0];
      if (typeof part !== "string" || !part.length)
        throw Error("Invalid Plasticity mesh chunk");
      text += part;
      if (!chunk.more) break;
    }
    const mesh = JSON.parse(text);
    if (mesh.key !== item.key) throw Error("Plasticity mesh key mismatch");
    meshes.push(mesh);
  }
  return meshes;
}
function basis(view) {
  const c = canvases[view],
    w = c.clientWidth,
    h = c.clientHeight;
  const base = Math.min(w, h),
    state = pan[view];
  if (state.base && base && state.base !== base) {
    state.x *= base / state.base;
    state.y *= base / state.base;
  }
  state.base = base;
  const size = base * state.zoom;
  return {
    w,
    h,
    size,
    perspective,
    distance: (sheet?.span ?? 1) * 1.3,
    left: (w - size) / 2 + pan[view].x,
    top: (h - size) / 2 + pan[view].y,
  };
}
// Use the sheet's world-to-screen transform for the grid as well as the mesh.
function drawGrid(ctx, view, { w, h, size, left, top }) {
  const [right, up] = sheet.axes[view];
  const px = size / sheet.span;
  if (!(px > 0)) return;
  const project = (axis) =>
    axis.reduce((sum, v, i) => sum + v * sheet.center[i], 0);
  const x0 = left + size / 2 - project(right) * px;
  const y0 = top + size / 2 + project(up) * px;
  const level = Math.log10(px / 8),
    power = Math.floor(level);
  const spacing = px * 10 ** -power;
  // At a decade boundary the old minor strokes become the new major strokes.
  const t = level - power;
  const alpha = isCAD()
    ? [0.04 * t, 0.04 + 0.04 * t, 0.08]
    : [0.15 * t, 0.15 + 0.15 * t, 0.3];
  if (view === "isometric" && perspective) {
    // Intersect the viewport rays with the XY plane, then draw the visible
    // lattice through the same pinhole camera as the solid mesh.
    const away = sheet.axes[view][2],
      distance = sheet.span * 1.3;
    const eye = sheet.center.map(
      (c, i) =>
        c -
        (right[i] * pan[view].x) / px +
        (up[i] * pan[view].y) / px -
        away[i] * distance,
    );
    const corners = [];
    for (const sx of [-w / 2, w / 2])
      for (const sy of [-h / 2, h / 2]) {
        const ray = away.map(
          (v, i) => v + (sx * right[i] + sy * up[i]) / (distance * px),
        );
        const depth = Math.min(
          2 * distance,
          Math.max(distance * 0.1, -eye[2] / Math.min(-1e-6, ray[2])),
        );
        corners.push(eye.map((c, i) => c + ray[i] * depth));
      }
    const unit = spacing / px;
    const min = [0, 1].map(
      (i) => Math.floor(Math.min(...corners.map((p) => p[i])) / unit) - 1,
    );
    const max = [0, 1].map(
      (i) => Math.ceil(Math.max(...corners.map((p) => p[i])) / unit) + 1,
    );
    function screen(x, y) {
      const delta = [x * unit - eye[0], y * unit - eye[1], -eye[2]];
      const dot = (a) => a.reduce((sum, v, i) => sum + v * delta[i], 0);
      const z = dot(away);
      return { x: dot(right), y: dot(up), z };
    }
    ctx.save();
    ctx.lineWidth = 1 / devicePixelRatio;
    for (const i of [0, 1]) {
      for (let k = min[i]; k <= max[i]; k++) {
        const point = (v) => (i ? screen(v, k) : screen(k, v));
        let a = point(min[1 - i]),
          b = point(max[1 - i]);
        if (a.z > b.z) [a, b] = [b, a];
        const near = distance * 0.1;
        if (b.z <= near) continue;
        if (a.z < near) {
          const f = (near - a.z) / (b.z - a.z);
          a = { x: a.x + f * (b.x - a.x), y: a.y + f * (b.y - a.y), z: near };
        }
        ctx.globalAlpha = k === 0 ? 0.65 : alpha[k % 10 ? 0 : k % 100 ? 1 : 2];
        ctx.strokeStyle = k === 0 ? (i ? "#c74c5c" : "#72a443") : "#000";
        ctx.beginPath();
        ctx.moveTo(
          w / 2 + (a.x * px * distance) / a.z,
          h / 2 - (a.y * px * distance) / a.z,
        );
        ctx.lineTo(
          w / 2 + (b.x * px * distance) / b.z,
          h / 2 - (b.y * px * distance) / b.z,
        );
        ctx.stroke();
      }
    }
    ctx.restore();
    return;
  }
  if (view === "isometric") {
    // Project the world XY lattice, including the world origin, onto the oblique camera.
    const dx = right[0] * spacing,
      dy = -up[0] * spacing;
    ctx.save();
    ctx.lineWidth = 1 / devicePixelRatio;
    for (const sign of [-1, 1]) {
      const slope = (sign * dy) / dx;
      const origin = y0 - slope * x0;
      const lo = Math.min(0, -slope * w),
        hi = Math.max(0, -slope * w) + h;
      const start = Math.ceil((lo - origin) / (2 * dy));
      for (
        let i = start;
        i < start + Math.ceil((hi - lo) / (2 * dy)) + 1;
        i++
      ) {
        const y = origin + i * 2 * dy;
        ctx.globalAlpha = i === 0 ? 0.65 : alpha[i % 10 ? 0 : i % 100 ? 1 : 2];
        ctx.strokeStyle =
          i === 0 ? (sign === 1 ? "#c74c5c" : "#72a443") : "#000";
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y + slope * w);
        ctx.stroke();
      }
    }
    ctx.restore();
    return;
  }
  const axisColor = (axis) =>
    ["#c74c5c", "#72a443", "#4b84c9"][axis.findIndex(Boolean)];
  function lines(origin, length, vertical, color) {
    const first = Math.ceil(-origin / spacing);
    const count = Math.ceil(length / spacing) + 1;
    for (let i = 0; i < count; i++) {
      const tick = first + i;
      const offset =
        (Math.round((origin + tick * spacing) * devicePixelRatio) + 0.5) /
        devicePixelRatio;
      ctx.globalAlpha =
        tick === 0 ? 0.65 : alpha[tick % 10 ? 0 : tick % 100 ? 1 : 2];
      ctx.strokeStyle = tick === 0 ? color : "#000";
      ctx.beginPath();
      ctx.moveTo(vertical ? offset : 0, vertical ? 0 : offset);
      ctx.lineTo(vertical ? offset : w, vertical ? h : offset);
      ctx.stroke();
    }
  }
  ctx.save();
  ctx.lineWidth = 1 / devicePixelRatio;
  lines(x0, w, true, axisColor(up));
  lines(y0, h, false, axisColor(right));
  ctx.restore();
}
function draw(view) {
  const canvas = canvases[view],
    f = frames[view];
  if (!f) return;
  const bounds = basis(view);
  const { left, top, w, h, size } = bounds,
    d = devicePixelRatio;
  if (!w || !h) return;
  $(view).querySelector("output").textContent =
    Math.round(pan[view].zoom * 100) + "%";
  canvas.width = w * d;
  canvas.height = h * d;
  const ctx = canvas.getContext("2d");
  ctx.scale(d, d);
  drawGrid(ctx, view, bounds);
  ctx.imageSmoothingQuality = "high";
  const dynamic = geometry?.render(view, bounds, selected, ctx);
  canvas.dataset.renderer = dynamic ? "three" : "image";
  if (!dynamic && !perspective) ctx.drawImage(f.image, left, top, size, size);
  if (drag?.view === view && drag.kind === "pick" && drag.moved) {
    const [x, y, a, b] = drag.coords;
    const box = [
      left + x * size,
      top + y * size,
      (a - x) * size,
      (b - y) * size,
    ];
    ctx.save();
    ctx.fillStyle = isCAD() ? "#a16aff33" : "#72aeff26";
    ctx.fillRect(...box);
    ctx.strokeStyle = "#fff";
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(...box);
    ctx.restore();
  }
  function outline(coords, num) {
    const [x, y, a, b] = coords;
    const px = left + x * size,
      py = top + y * size;
    ctx.strokeStyle = isCAD() ? "#bb9aff" : "#ffbc66";
    ctx.lineWidth = 1.6;
    ctx.fillStyle = isCAD() ? "#af80ff24" : "#ffbc661a";
    if (a !== undefined) {
      ctx.fillRect(px, py, (a - x) * size, (b - y) * size);
      ctx.strokeRect(px, py, (a - x) * size, (b - y) * size);
    } else {
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, 2 * Math.PI);
      ctx.stroke();
    }
    if (!num) return;
    const tx = Math.min(w - 11, left + Math.min(x, a ?? x) * size + 10);
    const ty = Math.max(11, top + Math.min(y, b ?? y) * size - 12);
    ctx.fillStyle = isCAD() ? "#bb9aff" : "#ffbc66";
    ctx.beginPath();
    ctx.arc(tx, ty, 10, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = "#12161b";
    ctx.font = "bold 12px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText(num, tx, ty + 4);
  }
  if (perspective) return;
  marks.forEach((m, i) => {
    if (m.view === view) outline(m.coords, i + 1);
  });
  if (drag?.view === view && drag.kind === "box") outline(drag.coords);
}
function redraw() {
  if (isDrawing()) return cad.redraw();
  Object.keys(views).forEach(draw);
}
function paint() {
  const focus = new Set(sheet.chosen);
  for (const f of Object.values(frames)) {
    const ctx = f.image.getContext("2d"),
      pixels = ctx.createImageData(sheet.size, sheet.size);
    const p = pixels.data;
    for (let i = 0, j = 0; i < f.ids.length; i++, j += 4) {
      const id = f.ids[i];
      if (!id) continue;
      const l = f.raw[j] / 255;
      if (selected.has(id) && isCAD()) {
        p[j] = f.wire[i] ? 185 : 96 + l * 87;
        p[j + 1] = f.wire[i] ? 146 : 55 + l * 94;
        p[j + 2] = f.wire[i] ? 255 : 164 + l * 91;
      } else if (selected.has(id)) {
        const layer = f.wire[i];
        // Blender Dark theme: 20% face selection, edges and outline.
        p[j] = layer ? 255 : 92 + l * 136;
        p[j + 1] = layer ? (layer === 2 ? 160 : 153) : 73 + l * 137;
        p[j + 2] = layer ? (layer === 2 ? 40 : 0) : 41 + l * 136;
      } else if (focus.has(id)) {
        p[j] = p[j + 1] = p[j + 2] = 51 + l * 170;
      } else {
        p[j] = p[j + 1] = p[j + 2] = 65 + l * 54;
      }
      p[j + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
  }
  $("selection").textContent =
    selected.size === 1
      ? names()[0]
      : selected.size
        ? english
          ? selected.size + " selected"
          : "已选 " + selected.size + " 项"
        : sheet.objects.length + (english ? " components" : " 个组件");
  $("selection").title = names().join(", ");
  for (const b of $("mode").children) b.disabled = !selected.size;
  drawTree();
  redraw();
}
const names = () => [...selected].map((id) => sheet.objects[id - 1].name);
async function decode(src, n, overlay) {
  const image = document.createElement("canvas");
  image.width = image.height = n;
  const ctx = image.getContext("2d"),
    img = new Image();
  img.src = "data:image/png;base64," + src;
  await img.decode();
  ctx.drawImage(img, 0, 0);
  const raw = ctx.getImageData(0, 0, n, n).data;
  const ids = new Uint16Array(n * n);
  for (let i = 0; i < ids.length; i++)
    ids[i] = raw[i * 4 + 1] + 256 * raw[i * 4 + 2];
  let wire = new Uint8Array(n * n);
  if (overlay) {
    const bytes = Uint8Array.from(atob(overlay), (c) => c.charCodeAt(0));
    const stream = new Blob([bytes])
      .stream()
      .pipeThrough(new DecompressionStream("deflate"));
    wire = new Uint8Array(await new Response(stream).arrayBuffer());
    if (wire.length !== n * n) throw Error(t("网格图层尺寸异常"));
  }
  return { image, raw, ids, wire };
}
function group(id, value) {
  for (const b of $(id).children)
    b.classList.toggle("active", b.value === value);
}
const tree = $("tree"),
  rows = $("rows");
let rowHeight = 19;
const collapsed = new Set();
const hiddenBranches = new Map();
const easing = "cubic-bezier(.22,.75,.24,1)";
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
function animateTree(change) {
  const previous = [...rows.children];
  const old = new Map(
    previous.map((el) => [el.dataset.key, el.getBoundingClientRect().top]),
  );
  change();
  if (reduceMotion.matches) return;
  const retained = new Set([...rows.children].map((el) => el.dataset.key));
  const rect = tree.getBoundingClientRect();
  for (const el of previous) {
    if (retained.has(el.dataset.key)) continue;
    const y = old.get(el.dataset.key);
    if (y < rect.top || y >= rect.bottom) continue;
    el.removeAttribute("id");
    el.removeAttribute("role");
    el.setAttribute("aria-hidden", "true");
    Object.assign(el.style, {
      position: "fixed",
      left: rect.left + 3 + "px",
      right: "auto",
      top: y + "px",
      width: rect.width - 6 + "px",
      pointerEvents: "none",
      zIndex: "2",
    });
    tree.append(el);
    const exit = el.animate(
      [{ opacity: 0.8 }, { opacity: 0, transform: "translateY(-9px)" }],
      { duration: 115, easing },
    );
    exit.onfinish = () => el.remove();
  }
  for (const el of rows.children) {
    const y = old.get(el.dataset.key);
    const offset = y === undefined ? -7 : y - el.getBoundingClientRect().top;
    if (offset || y === undefined)
      el.animate(
        [
          {
            transform: "translateY(" + offset + "px)",
            opacity: y === undefined ? 0 : 1,
          },
          { transform: "translateY(0)", opacity: 1 },
        ],
        { duration: 155, easing },
      );
  }
}
let allRows = [],
  visibleRows = [],
  cursor = null,
  anchor = null;
const byId = new Map();
const icon = (kind) =>
  '<svg aria-hidden="true" viewBox="0 0 16 16"><use href="#icon-' +
  kind +
  '"/></svg>';

function buildTree(initial = false) {
  rowHeight = isCAD() ? 28 : 19;
  rows.style.setProperty("--row-height", rowHeight + "px");
  allRows = [];
  byId.clear();
  const displayed = new Set(sheet.drawn);
  function visit(node, parent) {
    const key = JSON.stringify([
      parent?.identity,
      node.kind,
      node.identity ?? node.name,
    ]);
    const folder = node.kind === "scene" || node.kind === "collection";
    if (
      initial &&
      isCAD() &&
      parent &&
      folder &&
      node.identity?.startsWith("group:")
    )
      collapsed.add(key);
    const shown = !!node.id && displayed.has(node.id);
    const row = {
      ...node,
      parent,
      key,
      folder,
      shown,
      depth: parent ? parent.depth + 1 : 0,
      number: allRows.length,
    };
    allRows.push(row);
    if (node.id && !byId.has(node.id)) byId.set(node.id, row);
    row.children = (node.children || []).map((c) => visit(c, row));
    row.total = +!!node.reviewable;
    row.on = +shown;
    for (const child of row.children) {
      row.total += child.total;
      row.on += child.on;
    }
    row.end = allRows.length;
    return row;
  }
  visit(sheet.tree, null);
  cursor = allRows.find((r) => r.key === cursor?.key) || allRows[0];
  anchor = null;
  filterTree();
}
function hasOpenCollections() {
  return allRows.some(
    (r) => r.parent && r.children.length && !collapsed.has(r.key),
  );
}
function filterTree() {
  const query = $("search").value.trim().toLowerCase();
  const results = new Set();
  if (query) {
    for (const row of allRows) {
      if (!row.name.toLowerCase().includes(query)) continue;
      for (let p = row; p && !results.has(p); p = p.parent) results.add(p);
    }
  }
  visibleRows = [];
  function append(row) {
    if (query && !results.has(row)) return;
    row.index = visibleRows.length;
    visibleRows.push(row);
    row.open = query ? true : !collapsed.has(row.key);
    if (row.open) row.children.forEach(append);
  }
  if (allRows.length) append(allRows[0]);
  if (!cursor || visibleRows[cursor.index] !== cursor) cursor = visibleRows[0];
  rows.style.height = visibleRows.length * rowHeight + "px";
  $("fold").title = $("fold").ariaLabel = hasOpenCollections()
    ? t("折叠全部集合")
    : t("展开全部集合");
  drawTree();
}
function drawTree() {
  const start = Math.max(0, Math.floor(tree.scrollTop / rowHeight) - 3);
  const stop = Math.min(
    visibleRows.length,
    start + Math.ceil(tree.clientHeight / rowHeight) + 7,
  );
  const fragment = document.createDocumentFragment();
  for (let i = start; i < stop; i++) {
    const row = visibleRows[i],
      branch = row.children.length > 0;
    const el = document.createElement("div");
    el.id = "node-" + i;
    el.dataset.index = i;
    el.dataset.key = row.key;
    el.style.top = i * rowHeight + "px";
    el.setAttribute("role", "treeitem");
    el.setAttribute("aria-level", row.depth + 1);
    const selectedFolder =
      isCAD() &&
      row.folder &&
      row.on > 0 &&
      descendants(row).every((child) => !child.shown || selected.has(child.id));
    el.setAttribute("aria-selected", selectedFolder || selected.has(row.id));
    if (branch) el.setAttribute("aria-expanded", row.open);
    const group = row.folder || (!row.reviewable && branch);
    const count = group ? row.on : +row.shown;
    const toggle = group ? row.total : row.reviewable;
    const inactive = toggle ? !count : !row.visible;
    el.className =
      "treeitem" +
      (inactive ? " inactive" : "") +
      (group && count && count < row.total ? " mixed" : "") +
      (cursor === row ? " cursor" : "");
    const kind = row.folder
      ? row.kind
      : ["MESH", "LIGHT", "CAMERA"].includes(row.kind)
        ? row.kind
        : "object";
    el.innerHTML =
      '<span class="indent" style="width:' +
      row.depth * 17 +
      'px"></span>' +
      '<span class="disclosure" ' +
      (branch ? 'data-action="fold"' : "") +
      ">" +
      (branch ? icon("arrow") : "") +
      "</span>" +
      '<span class="' +
      (row.folder ? "folder" : "type") +
      '">' +
      icon(isCAD() ? (row.folder ? "folder" : "solid") : kind) +
      "</span>" +
      '<span class="item-name"></span><span class="eye" ' +
      (toggle ? 'data-action="eye"' : "") +
      ">" +
      icon(inactive ? "shut" : "open") +
      "</span>";
    let label = row.name;
    if (isCAD() && !row.parent) label = english ? "Scene" : "场景";
    else if (isCAD() && !row.folder) label = label.replace(/^#R?\d+ · /, "");
    el.querySelector(".item-name").textContent = label;
    el.title = row.name + (toggle ? "" : t(" · 仅显示场景信息"));
    el.lastElementChild.title = toggle
      ? (count ? t("隐藏 ") : t("显示 ")) + row.name
      : "";
    fragment.append(el);
  }
  rows.replaceChildren(fragment);
  if (!visibleRows.length)
    rows.innerHTML = '<div class="empty">' + t("无匹配项") + "</div>";
  if (cursor)
    tree.setAttribute("aria-activedescendant", "node-" + cursor.index);
  else tree.removeAttribute("aria-activedescendant");
}
function scrollToRow(row) {
  if (!row) return;
  const top = row.index * rowHeight;
  if (top < tree.scrollTop) tree.scrollTop = top;
  else if (top + rowHeight > tree.scrollTop + tree.clientHeight)
    tree.scrollTop = top + rowHeight - tree.clientHeight;
  drawTree();
}
function revealPick(id) {
  const row = byId.get(id);
  if (!row) return;
  if ($("search").value && visibleRows[row.index] !== row)
    $("search").value = "";
  for (let p = row.parent; p; p = p.parent) collapsed.delete(p.key);
  cursor = anchor = row;
  filterTree();
  scrollToRow(row);
}
function descendants(row) {
  const group = row.folder || (!row.reviewable && row.children.length);
  return group
    ? allRows.slice(row.number, row.end).filter((r) => r.reviewable)
    : [row];
}
function toggleVisibility(row) {
  let targets = descendants(row);
  const hide = targets.some((r) => r.shown);
  if (row.folder || !row.reviewable) {
    if (hide)
      hiddenBranches.set(
        row.key,
        new Set(targets.filter((r) => r.shown).map((r) => r.name)),
      );
    const saved = hiddenBranches.get(row.key);
    if (saved) targets = targets.filter((r) => saved.has(r.name));
  }
  const next = new Set(scopes);
  const isolated =
    mode === "isolate" && scopes.some((s) => s.startsWith("object:"));
  for (const r of targets) {
    next.delete("hide:" + r.name);
    if (hide) next.add("hide:" + r.name);
    if (!hide && !r.visible) next.add("show:" + r.name);
    if (!hide && isolated) next.add("object:" + r.name);
  }
  reload([...next], mode, null, true);
}
function fold(row, close) {
  if (!row.children.length) return;
  if ($("search").value) $("search").value = "";
  if (close) collapsed.add(row.key);
  else collapsed.delete(row.key);
  animateTree(() => {
    filterTree();
    scrollToRow(row);
  });
}
function selectRow(row, event) {
  if (!row) return;
  cursor = row;
  const range = event.shiftKey && anchor;
  const targets = range
    ? visibleRows.slice(
        Math.min(anchor.index, row.index),
        Math.max(anchor.index, row.index) + 1,
      )
    : descendants(row);
  const ids = new Set(targets.filter((r) => r.shown).map((r) => r.id));
  if (!ids.size) {
    drawTree();
    return;
  }
  const add = event.ctrlKey || event.metaKey;
  const remove = add && [...ids].every((id) => selected.has(id));
  if (!add && !event.shiftKey) selected.clear();
  for (const id of ids)
    if (remove) selected.delete(id);
    else selected.add(id);
  if (!range) anchor = row;
  paint();
}
let lastClicked;
tree.onclick = (e) => {
  if (busy || !sheet) return;
  const item = e.target.closest(".treeitem");
  if (!item) {
    lastClicked = null;
    selected.clear();
    paint();
    return;
  }
  const row = visibleRows[Number(item.dataset.index)];
  const action = e.target.closest("[data-action]")?.dataset.action;
  cursor = row;
  if (action === "fold") fold(row, row.open);
  else if (action === "eye") toggleVisibility(row);
  else if (
    e.detail === 2 &&
    lastClicked === row &&
    row.shown &&
    row.id &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.shiftKey
  ) {
    // The virtual list replaces its DOM rows on every click. Use the logical row.
    selected = new Set([row.id]);
    paint();
    if (isDrawing()) {
      reload(["object:" + row.name], "isolate", null, true).then(() =>
        cad.fitAll(),
      );
      return;
    }
    const previousView = activeView;
    for (const view in views) frameSelected(view);
    activate(previousView);
  } else selectRow(row, e);
  lastClicked = action ? null : row;
};
tree.onkeydown = (e) => {
  if (!cursor || busy) return;
  const row = cursor;
  if (e.key === "ArrowRight") {
    if (!row.open) fold(row, false);
    else cursor = row.children[0] || row;
  } else if (e.key === "ArrowLeft") {
    if (row.open && row.children.length) fold(row, true);
    else cursor = row.parent || row;
  } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
    const index =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? visibleRows.length - 1
          : row.index + (e.key === "ArrowDown" ? 1 : -1);
    cursor = visibleRows[index] || row;
    if (!e.ctrlKey) selectRow(cursor, e);
  } else if (e.key === "Enter" || e.key === " ") selectRow(row, e);
  else return;
  e.preventDefault();
  scrollToRow(cursor);
};
tree.onscroll = drawTree;
new ResizeObserver(drawTree).observe(tree);
$("search").oninput = () => {
  tree.scrollTop = 0;
  anchor = null;
  filterTree();
};
$("fold").onclick = () => {
  const close = hasOpenCollections();
  $("search").value = "";
  collapsed.clear();
  if (close)
    for (const r of allRows)
      if (r.parent && r.children.length) collapsed.add(r.key);
  animateTree(filterTree);
};
function listMarks() {
  const root = $("marks");
  root.replaceChildren();
  $("count").textContent = marks.length;
  $("clear").disabled = !marks.length;

  marks.forEach((mark, i) => {
    const row = document.createElement("div"),
      label = document.createElement("span");
    const note = document.createElement("input"),
      remove = document.createElement("button");
    row.className = "row";
    label.textContent = i + 1 + " · " + t(views[mark.view][0]);
    note.placeholder = t("补充设计意图");
    note.value = mark.note;
    note.maxLength = 500;
    note.oninput = () => {
      mark.note = note.value;
    };
    remove.textContent = "×";
    remove.title = t("删除标记");
    remove.onclick = () => {
      marks.splice(i, 1);
      listMarks();
      redraw();
    };
    row.append(label, note, remove);
    root.append(row);
  });
}
function activate(view) {
  activeView = view;
  $("zoom").textContent = Math.round(pan[view].zoom * 100) + "%";
  $("zoom").title = english
    ? "Reset " + t(views[view][0]) + " view"
    : "复位" + views[view][0] + "视图";
}
function animateView(view, target) {
  const state = pan[view],
    start = performance.now();
  const from = { x: state.x, y: state.y, zoom: state.zoom };
  cancelAnimationFrame(state.frame);
  state.target = target.zoom;
  activate(view);
  function step(now) {
    if (pan[view] !== state) return;
    const t = reduceMotion.matches
      ? 1
      : Math.min(1, Math.max(0, (now - start) / 160));
    // Cubic Bézier control points (1/3,1) and (2/3,1).
    const amount = 1 - (1 - t) ** 3;
    for (const k of ["x", "y", "zoom"])
      state[k] = from[k] + (target[k] - from[k]) * amount;
    if (activeView === view) activate(view);
    draw(view);
    if (t < 1) state.frame = requestAnimationFrame(step);
    else delete state.target;
  }
  state.frame = requestAnimationFrame(step);
}
function frameSelected(view) {
  if (!selected.size) return;
  const { w, h } = basis(view),
    base = Math.min(w, h);
  const bounds = sheet.axes[view].map((axis) => {
    let lo = Infinity,
      hi = -Infinity;
    for (const id of selected) {
      const p = sheet.objects[id - 1];
      const c = axis.reduce(
        (n, v, i) => n + (p.origin[i] - sheet.center[i]) * v,
        0,
      );
      const extent = axis.reduce((n, v, i) => n + Math.abs(v) * p.extent[i], 0);
      lo = Math.min(lo, c - extent / 2);
      hi = Math.max(hi, c + extent / 2);
    }
    return { mid: (hi + lo) / 2, span: hi - lo };
  });
  const [a, b, depth] = bounds;
  const nearScale = perspective
    ? 1 + (depth.mid - depth.span / 2) / basis(view).distance
    : 1;
  const zoom = Math.min(
    1e7,
    Math.max(
      0.25,
      ((0.8 * nearScale * sheet.span) / base) *
        Math.min(w / a.span, h / b.span),
    ),
  );
  const pixels = (zoom * base) / sheet.span;
  animateView(view, { zoom, x: -a.mid * pixels, y: b.mid * pixels });
}
function setZoom(view, value, x, y) {
  const { w, h } = basis(view);
  const state = pan[view],
    scale = Math.min(1e7, Math.max(0.25, value));
  const dx = (x ?? w / 2) - w / 2,
    dy = (y ?? h / 2) - h / 2;
  animateView(view, {
    x: dx - ((dx - state.x) * scale) / state.zoom,
    y: dy - ((dy - state.y) * scale) / state.zoom,
    zoom: scale,
  });
}
function finishPick(view, start, e, pos) {
  const precise = geometry?.hits(
    view,
    start.moved ? [...start.coords.slice(0, 2), ...pos] : pos,
  );
  if (!precise && perspective) return;
  const hits = precise || new Set(),
    [x, y] = start.coords;
  if (!precise && start.moved) {
    const n = sheet.size,
      ids = frames[view].ids;
    const left = Math.floor(Math.min(x, pos[0]) * n),
      top = Math.floor(Math.min(y, pos[1]) * n);
    const right = Math.ceil(Math.max(x, pos[0]) * n),
      bottom = Math.ceil(Math.max(y, pos[1]) * n);
    for (let v = top; v < bottom; v++)
      for (let u = left; u < right; u++) {
        const id = ids[v * n + u];
        if (id) hits.add(id);
      }
  } else if (!precise) {
    const id = pick(view, pos);
    if (id) hits.add(id);
  }
  const subtract = e.ctrlKey || e.metaKey;
  if (!e.shiftKey && !subtract) selected.clear();
  for (const id of hits) {
    if (subtract || (!start.moved && e.shiftKey && selected.has(id)))
      selected.delete(id);
    else selected.add(id);
  }
  paint();
  revealPick([...hits].find((id) => selected.has(id)));
}
const expired = [];
function identity(data, id) {
  const obj = data.objects[id - 1];
  return JSON.stringify([
    data.source,
    data.windowId ?? data.process,
    data.sceneId,
    obj.identity ?? obj.name,
  ]);
}
function historyLabels() {
  $("history").textContent = expired
    .map(
      (m) =>
        t("已过期") +
        " · " +
        m.version.slice(0, 7) +
        " · " +
        t(views[m.view][0]) +
        " #" +
        m.number +
        "  " +
        m.note,
    )
    .join("\n");
}
async function reload(
  next = scopes,
  display = mode,
  initial = null,
  preserve = false,
  source = sheet?.source ?? "blender",
  automatic = false,
) {
  if (busy) return;
  busy = true;
  $("submit").disabled = true;
  $("refresh").disabled = true;
  if (!automatic)
    status(
      source === "plasticity" ? "正在读取 Plasticity…" : "正在读取 Blender…",
    );
  try {
    const result =
      initial ??
      (await call("sheet_capture", { scopes: next, mode: display, source }))
        .structuredContent;
    const data = result.sheet;
    if (queuedSwitch) return;
    const decoded = await Promise.all(
      Object.keys(views).map((k) =>
        decode(data.views[k], data.size, data.overlays?.[k]),
      ),
    );
    if (queuedSwitch) return;
    const changed = sheet && sheet.version !== data.version;
    const switching = sheet?.source !== data.source;
    const keep =
      preserve && sheet
        ? new Set([...selected].map((id) => identity(sheet, id)))
        : new Set();
    if (changed) {
      marks.forEach((mark, i) =>
        expired.push({
          version: sheet.version,
          view: mark.view,
          number: i + 1,
          note: mark.note,
        }),
      );
      historyLabels();
      marks = [];
      selected.clear();
    }
    if (switching) {
      $("search").value = "";
      hiddenBranches.clear();
      setDrawing(false);
    }
    if (!preserve || switching) {
      for (const v in views) pan[v] = { x: 0, y: 0, zoom: 1 };
      activate(activeView);
    }
    Object.keys(views).forEach((key, i) => (frames[key] = decoded[i]));
    sheet = data;
    retrySource = null;
    geometry?.reset(data);
    mode = data.mode;
    scopes = data.scopes;
    document.body.classList.toggle("plasticity", isCAD());
    group("sources", source);
    const project = $("project");
    project.textContent = isCAD()
      ? data.file
      : (data.file.split(/[\\/]/).pop() || t("未保存")) + "  /  " + data.scene;
    project.title = data.file + " · " + data.version;
    group("mode", scopes.some((s) => s.startsWith("object:")) ? mode : "");
    buildTree(switching);
    if (changed && preserve) {
      for (const [id, row] of byId)
        if (row.shown && keep.has(identity(data, id))) selected.add(id);
    }
    if (changed || !automatic) listMarks();
    paint();
    if (isDrawing()) cad.refresh();
    else await geometry?.settle();
    retryGeometry = false;
    rev = result.revision;
    status(perspective ? "透视模式 · 切回正交以添加批注" : hint);
  } catch (e) {
    if (!local && source !== sheet?.source) retrySource = source;
    status(e.message, true);
    if (isDrawing()) $("cad-status").textContent = e.message;
  } finally {
    busy = false;
    $("submit").disabled = !sheet;
    $("refresh").disabled = false;
    drainSwitch();
  }
}
function pointer(event, view) {
  const { left, top, size } = basis(view);
  const clamp = (v) => Math.max(0, Math.min(1, v));
  return [
    clamp((event.offsetX - left) / size),
    clamp((event.offsetY - top) / size),
  ];
}
function pick(view, [x, y]) {
  const hit = geometry?.hits(view, [x, y]);
  if (!hit && perspective) return 0;
  if (hit) return hit.values().next().value || 0;
  const n = sheet.size;
  return frames[view].ids[
    Math.min(n - 1, Math.floor(y * n)) * n + Math.min(n - 1, Math.floor(x * n))
  ];
}
function toggleFull(section) {
  const from = section.getBoundingClientRect();
  const full = section.classList.toggle("full");
  if (!reduceMotion.matches) {
    const to = section.getBoundingClientRect();
    section.animate(
      [
        {
          transformOrigin: "0 0",
          transform:
            "translate(" +
            (from.left - to.left) +
            "px," +
            (from.top - to.top) +
            "px) scale(" +
            from.width / to.width +
            "," +
            from.height / to.height +
            ")",
          zIndex: 5,
        },
        { transformOrigin: "0 0", transform: "none", zIndex: 5 },
      ],
      { duration: 260, easing },
    );
  }
  return full;
}
function setup(view) {
  const section = $(view),
    canvas = document.createElement("canvas"),
    title = document.createElement("span");
  const expand = document.createElement("button");
  title.innerHTML = t(views[view][0]) + "<small>" + views[view][1] + "</small>";
  expand.textContent = "⛶";
  expand.title = t("放大此视图");
  expand.onclick = () => {
    activate(view);
    const full = toggleFull(section);
    expand.textContent = full ? "×" : "⛶";
    expand.title = full ? t("恢复四视图") : t("放大此视图");
  };
  section.append(canvas, title, expand, document.createElement("output"));
  canvases[view] = canvas;
  pan[view] = { x: 0, y: 0, zoom: 1 };
  new ResizeObserver(() => draw(view)).observe(section);
  canvas.onpointerenter = () => activate(view);
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onwheel = (e) => {
    e.preventDefault();
    setZoom(
      view,
      (pan[view].target ?? pan[view].zoom) *
        Math.exp(
          -Math.min(240, Math.max(-240, e.deltaY * (e.deltaMode ? 16 : 1))) *
            0.002,
        ),
      e.offsetX,
      e.offsetY,
    );
  };
  canvas.onpointerdown = (e) => {
    if (!sheet || busy) return;
    cancelAnimationFrame(pan[view].frame);
    delete pan[view].target;
    activate(view);
    canvas.setPointerCapture(e.pointerId);
    drag = {
      view,
      kind: e.button === 0 ? tool : "pan",
      coords: pointer(e, view),
      x: e.clientX,
      y: e.clientY,
    };
  };
  canvas.onpointermove = (e) => {
    if (!sheet) return;
    const coords = pointer(e, view);
    if (!drag) {
      const id = pick(view, coords);
      canvas.title = id ? sheet.objects[id - 1].name : "";
    } else if (drag.view === view) {
      if (drag.kind === "pan") {
        pan[view].x += e.clientX - drag.x;
        pan[view].y += e.clientY - drag.y;
        drag.x = e.clientX;
        drag.y = e.clientY;
      }
      if (
        drag.kind === "pick" &&
        Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4
      )
        drag.moved = true;
      if (drag.kind === "box" || drag.moved)
        drag.coords = [...drag.coords.slice(0, 2), ...coords];
      draw(view);
    }
  };
  canvas.onpointercancel = () => {
    drag = null;
    draw(view);
  };
  canvas.onpointerup = (e) => {
    const start = drag;
    drag = null;
    if (!start || start.view !== view || start.kind === "pan") return;
    const pos = pointer(e, view);
    if (start.kind === "pick") {
      finishPick(view, start, e, pos);
    } else {
      if (marks.length >= 24) return status("每次最多 24 个标记", true);
      const coords =
        start.kind === "box" ? [...start.coords.slice(0, 2), ...pos] : pos;
      marks.push({ view, coords, note: "" });
      listMarks();
      draw(view);
      $("marks").lastElementChild.scrollIntoView({ block: "nearest" });
    }
  };
}
async function submit() {
  if (!sheet || busy) return;
  busy = true;
  $("submit").disabled = true;
  status("正在核对截图版本…");
  try {
    const result = await call("save_review", {
      sheet: {
        source: sheet.source,
        version: sheet.version,
        scopes,
        mode,
        selected: names(),
        marks,
      },
    });
    const ref = result.structuredContent.reference;
    const text = t("请用 Blender Visual 的 read_review 读取审阅 ") + ref;
    if (canAttach) {
      try {
        await rpc("ui/update-model-context", { content: result.content });
        status("已附加至下一条消息 · ", false, ref);
        return;
      } catch {
        canAttach = false;
        $("submit").textContent = t("复制审阅引用");
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      status("已复制，请粘贴到 Codex · ", false, ref);
    } catch {
      status(text);
    }
  } catch (e) {
    status(e.message, true);
  } finally {
    busy = false;
    $("submit").disabled = false;
    drainSwitch();
  }
}
for (const view in views) setup(view);
const isCAD = () => sheet?.source === "plasticity";
const isDrawing = () => document.body.classList.contains("drawing");
const cad = plasticityViewer();
$("projection").onclick = () => {
  if (!geometry || busy || drag) return;
  perspective = !perspective;
  $("projection").setAttribute("aria-checked", String(perspective));
  for (const b of $("tools").children)
    b.disabled = perspective && b.value !== "pick";
  if (perspective) {
    tool = "pick";
    group("tools", tool);
  }
  status(perspective ? "透视模式 · 切回正交以添加批注" : hint);
  redraw();
};
let monitoring = true;
function setDrawing(on) {
  if (!on) cad.cancel();
  document.body.classList.toggle("drawing", on);
  $("drawing-toggle").setAttribute("aria-checked", String(on));
}
$("monitor").onclick = (e) => {
  monitoring = !monitoring;
  e.currentTarget.classList.toggle("active", monitoring);
  e.currentTarget.setAttribute("aria-pressed", String(monitoring));
};
$("drawing-toggle").onclick = () => {
  if (busy || !sheet) return;
  setDrawing(!isDrawing());
  if (isDrawing()) cad.refresh();
  else redraw();
};
// A host result can arrive while the startup fallback or a poll is in flight.
let queuedSwitch = null,
  retrySource = null,
  userSelectedSource = false;
function drainSwitch() {
  if (!queuedSwitch || !ready) return;
  const { source, initial } = queuedSwitch;
  queuedSwitch = null;
  switchSource(source, initial);
}
function switchSource(source, initial) {
  retrySource = null;
  if (busy) {
    queuedSwitch = { source, initial };
    return;
  }
  return reload([], "isolate", initial, false, source);
}
for (const button of $("sources").children)
  button.onclick = () => {
    if (!ready) return;
    userSelectedSource = true;
    if (busy || retrySource || !button.classList.contains("active"))
      switchSource(button.value);
  };
const divider = $("divider"),
  workspace = $("workspace");
let preferredWidth = 310;
function resizeList(width = preferredWidth) {
  const max = Math.floor(workspace.clientWidth * 0.56);
  const min = Math.min(196, max);
  const value = Math.max(min, Math.min(max, Math.round(width)));
  divider.setAttribute("aria-valuemin", min);
  divider.setAttribute("aria-valuemax", max);
  divider.setAttribute("aria-valuenow", value);
  workspace.style.setProperty("--list-width", value + "px");
  return value;
}
new ResizeObserver(() => resizeList()).observe(workspace);
divider.onpointerdown = (e) => {
  divider.setPointerCapture(e.pointerId);
  e.preventDefault();
};
divider.onpointermove = (e) => {
  if (divider.hasPointerCapture(e.pointerId))
    preferredWidth = resizeList(
      workspace.getBoundingClientRect().right - e.clientX - 3,
    );
};
divider.onkeydown = (e) => {
  if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
    e.preventDefault();
    preferredWidth = resizeList(
      +$("divider").getAttribute("aria-valuenow") +
        (e.key === "ArrowLeft" ? 16 : -16),
    );
  }
};
divider.ondblclick = () => {
  preferredWidth = resizeList(310);
};
$("language").onclick = () => {
  english = !english;
  try {
    localStorage.setItem(languageKey, english ? "en" : "zh");
  } catch {
    // Storage is optional in embedded MCP Apps.
  }
  localizeTemplate();
  cad.translate();
  historyLabels();
  $("host").textContent = !geometry
    ? t("图像预览")
    : local
      ? t("本地审阅")
      : "MCP App";
  $("submit").textContent = canAttach ? t("附加到对话") : t("复制审阅引用");
  for (const view in views) {
    const section = $(view);
    section.querySelector("span").firstChild.data = t(views[view][0]);
    section.querySelector("button").title = section.classList.contains("full")
      ? t("恢复四视图")
      : t("放大此视图");
  }
  activate(activeView);
  if (sheet) {
    if (!sheet.file)
      $("project").textContent = t("未保存") + "  /  " + sheet.scene;
    filterTree();
    listMarks();
    paint();
  }
  status(lastStatus.text, lastStatus.error, lastStatus.suffix);
};
$("refresh").onclick = () =>
  retrySource ? switchSource(retrySource) : reload(scopes, mode, null, true);
$("reset").onclick = () => {
  hiddenBranches.clear();
  reload([]);
};
$("clear").onclick = () => {
  marks = [];
  listMarks();
  redraw();
};
$("submit").onclick = submit;
$("minus").onclick = () => setZoom(activeView, pan[activeView].zoom / 1.25);
$("plus").onclick = () => setZoom(activeView, pan[activeView].zoom * 1.25);
$("zoom").onclick = () => animateView(activeView, { x: 0, y: 0, zoom: 1 });
for (const b of $("tools").children)
  b.onclick = () => {
    tool = b.value;
    group("tools", tool);
  };
for (const b of $("mode").children)
  b.onclick = () => {
    const visibility = scopes.filter(
      (s) => s.startsWith("hide:") || s.startsWith("show:"),
    );
    const next = names().map((n) => "object:" + n);
    reload([...visibility, ...next], b.value, null, true);
  };
document.addEventListener("keydown", (e) => {
  if (isDrawing() && e.target.tagName !== "INPUT") return cad.key(e);
  if (
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    e.target.tagName !== "INPUT" &&
    (e.code === "KeyF" || e.code === "NumpadDecimal")
  ) {
    e.preventDefault();
    frameSelected(activeView);
  }
  if (e.key === "Escape") {
    if (e.target === $("search")) {
      $("search").value = "";
      filterTree();
      return;
    }
    document.querySelector(".full button")?.click();
  }
});
async function boot() {
  $("host").textContent = local ? t("本地审阅") : "MCP App";
  try {
    const { geometryViewer } = BlenderVisual;
    geometry = geometryViewer(fetchGeometry, redraw, (message) => {
      retryGeometry = true;
      status(message, true);
    });
  } catch (e) {
    $("projection").disabled = true;
    $("host").textContent = t("图像预览");
    $("host").title = e.message;
  }
  if (local) {
    ready = true;
    const params = new URLSearchParams(
      location.hash.slice(1).split("&").slice(1).join("&"),
    );
    if (params.get("source") === "plasticity") switchSource("plasticity");
    else await reload(params.getAll("scope"));
  } else {
    let startupSource = "blender";
    window.addEventListener("message", (e) => {
      if (e.source !== parent || e.data?.jsonrpc !== "2.0") return;
      const msg = e.data;
      if (pending.has(msg.id)) {
        pending.get(msg.id)(msg);
        pending.delete(msg.id);
      }
      if (msg.method === "ui/notifications/tool-input") {
        startupSource = msg.params?.arguments?.source ?? "blender";
      }
      if (
        msg.method === "ui/notifications/tool-result" &&
        !userSelectedSource
      ) {
        const meta = [msg.params?._meta, msg.params?.structuredContent].find(
          (value) => value?.sheet,
        );
        if (meta?.sheet) switchSource(meta.sheet.source, meta);
      }
      if (msg.method === "ui/resource-teardown") {
        cad.cancel();
        ready = false;
        parent.postMessage({ jsonrpc: "2.0", id: msg.id, result: {} }, "*");
      }
    });
    const init = await rpc("ui/initialize", {
      protocolVersion: "2026-01-26",
      appInfo: { name: "blender-visual", version: "1.3.0" },
      appCapabilities: { availableDisplayModes: ["fullscreen", "inline"] },
    });
    const caps = init.hostCapabilities;
    canAttach = !!(
      caps?.updateModelContext?.image ||
      caps?.experimental?.["openai/modelContext"]
    );
    if (canAttach) $("submit").textContent = t("附加到对话");
    ready = true;
    notify("ui/notifications/initialized");
    notify("ui/notifications/size-changed", { height: 720 });
    setTimeout(() => {
      if (ready && !sheet && !busy && !retrySource && !userSelectedSource)
        switchSource(startupSource);
    }, 900);
  }
}
let polling = false,
  disconnected = false;
async function poll() {
  if (ready && retrySource && !busy && !polling && !document.hidden && !drag) {
    if (retrySource !== "plasticity" || monitoring)
      await switchSource(retrySource);
    return;
  }
  if (
    !ready ||
    busy ||
    polling ||
    document.hidden ||
    drag ||
    !sheet ||
    (isCAD() && !monitoring)
  )
    return;
  polling = true;
  const current = sheet;
  try {
    const { structuredContent: signal } = await call("sheet_revision", {
      source: sheet.source,
    });
    if (
      current !== sheet ||
      busy ||
      retrySource ||
      signal.busy ||
      document.hidden ||
      drag
    )
      return;
    if (retryGeometry || signal.revision !== rev)
      await reload(scopes, mode, null, true, sheet.source, true);
    else if (disconnected) {
      status(hint);
      if (isDrawing()) cad.refresh();
    }
    disconnected = false;
  } catch (e) {
    if (current === sheet) {
      disconnected = true;
      status(e.message, true);
      if (isDrawing()) $("cad-status").textContent = e.message;
    }
  } finally {
    polling = false;
  }
}
setInterval(poll, 3000);
document.addEventListener("visibilitychange", poll);
boot().catch((e) => status(e.message, true));
