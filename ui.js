"use strict";
const $ = (id) => document.getElementById(id);
const translations = new Map([
  ["三视图 · Blender Visual", "Orthographic Views · Blender Visual"],
  ["三视图", "Ortho Views"],
  ["重新读取 Blender 场景", "Reload the Blender scene"],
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
  ["恢复三视图", "Restore all views"],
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
  "title, header *, main *, footer *, section, aside *",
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
  front: ["正视", "X Z"],
  right: ["右视", "Y Z"],
};
const local = parent === window;
const [token] = location.hash.slice(1).split("&");
const pending = new Map();
let geometry;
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
        ? "Missing " + field + ". Reopen the viewer."
        : "宿主未返回 " + field + "，请重新打开三视图",
    );
  return { ...result, structuredContent: data };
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
  const alpha = [0.15 * t, 0.15 + 0.15 * t, 0.3];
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
  canvas.width = w * d;
  canvas.height = h * d;
  const ctx = canvas.getContext("2d");
  ctx.scale(d, d);
  drawGrid(ctx, view, bounds);
  ctx.imageSmoothingQuality = "high";
  const dynamic = geometry?.render(view, bounds, selected, ctx);
  canvas.dataset.renderer = dynamic ? "three" : "image";
  if (!dynamic) ctx.drawImage(f.image, left, top, size, size);
  if (drag?.view === view && drag.kind === "pick" && drag.moved) {
    const [x, y, a, b] = drag.coords;
    const box = [
      left + x * size,
      top + y * size,
      (a - x) * size,
      (b - y) * size,
    ];
    ctx.save();
    ctx.fillStyle = "#72aeff26";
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
    ctx.strokeStyle = "#ffbc66";
    ctx.lineWidth = 1.6;
    ctx.fillStyle = "#ffbc661a";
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
    ctx.fillStyle = "#ffbc66";
    ctx.beginPath();
    ctx.arc(tx, ty, 10, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = "#12161b";
    ctx.font = "bold 12px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText(num, tx, ty + 4);
  }
  marks.forEach((m, i) => {
    if (m.view === view) outline(m.coords, i + 1);
  });
  if (drag?.view === view && drag.kind === "box") outline(drag.coords);
}
function redraw() {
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
      if (selected.has(id)) {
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
  rows = $("rows"),
  rowHeight = 19;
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

function buildTree() {
  allRows = [];
  byId.clear();
  const hidden = new Set(
    scopes.filter((s) => s.startsWith("hide:")).map((s) => s.slice(5)),
  );
  const isolated =
    scopes.some((s) => s.startsWith("object:")) && mode === "isolate";
  const chosen = new Set(sheet.chosen);
  function visit(node, parent) {
    const key = JSON.stringify([parent?.number, node.kind, node.name]);
    const folder = node.kind === "scene" || node.kind === "collection";
    const shown =
      !!node.id && !hidden.has(node.name) && (!isolated || chosen.has(node.id));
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
    el.setAttribute("aria-selected", selected.has(row.id));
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
      icon(kind) +
      "</span>" +
      '<span class="item-name"></span><span class="eye" ' +
      (toggle ? 'data-action="eye"' : "") +
      ">" +
      icon(inactive ? "shut" : "open") +
      "</span>";
    el.querySelector(".item-name").textContent = row.name;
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
tree.onclick = (e) => {
  if (busy || !sheet) return;
  const item = e.target.closest(".treeitem");
  if (!item) {
    selected.clear();
    paint();
    return;
  }
  const row = visibleRows[Number(item.dataset.index)];
  const action = e.target.closest("[data-action]")?.dataset.action;
  cursor = row;
  if (action === "fold") fold(row, row.open);
  else if (action === "eye") toggleVisibility(row);
  else selectRow(row, e);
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
  const bounds = sheet.axes[view].slice(0, 2).map((axis) => {
    const i = axis.findIndex(Boolean);
    let lo = Infinity,
      hi = -Infinity;
    for (const id of selected) {
      const p = sheet.objects[id - 1];
      const c = (p.origin[i] - sheet.center[i]) * axis[i];
      lo = Math.min(lo, c - p.extent[i] / 2);
      hi = Math.max(hi, c + p.extent[i] / 2);
    }
    return { mid: (hi + lo) / 2, span: hi - lo };
  });
  const [a, b] = bounds;
  const zoom = Math.min(
    1e7,
    Math.max(
      0.25,
      ((0.8 * sheet.span) / base) * Math.min(w / a.span, h / b.span),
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
async function reload(
  next = scopes,
  display = mode,
  initial = null,
  preserve = false,
) {
  if (busy) return;
  const previous = preserve && sheet ? names() : [];
  busy = true;
  $("submit").disabled = true;
  $("refresh").disabled = true;
  status("正在读取 Blender…");
  try {
    const result =
      initial ||
      (await call("sheet_capture", { scopes: next, mode: display }))
        .structuredContent;
    const data = result.sheet;
    const decoded = await Promise.all(
      Object.keys(views).map((k) =>
        decode(data.views[k], data.size, data.overlays?.[k]),
      ),
    );
    Object.keys(views).forEach((key, i) => (frames[key] = decoded[i]));
    const changed = sheet && sheet.version !== data.version;
    const cleared = changed && marks.length;
    if (changed) {
      marks = [];
      selected.clear();
      if (
        !preserve ||
        sheet.span !== data.span ||
        sheet.center.some((v, i) => v !== data.center[i])
      ) {
        for (const v in views) pan[v] = { x: 0, y: 0, zoom: 1 };
        activate(activeView);
      }
    }
    sheet = data;
    geometry?.reset(data);
    rev = result.revision;
    mode = data.mode;
    scopes = data.scopes;
    const project = $("project");
    project.textContent =
      (data.file.split(/[\\/]/).pop() || t("未保存")) + "  /  " + data.scene;
    project.title = data.file + " · " + data.version;
    group("mode", scopes.some((s) => s.startsWith("object:")) ? mode : "");
    buildTree();
    if (changed && preserve) {
      const keep = new Set(previous);
      for (const [id, row] of byId)
        if (row.shown && keep.has(row.name)) selected.add(id);
    }
    listMarks();
    paint();
    status(cleared ? "截图版本已变，已清除旧标记" : hint);
  } catch (e) {
    status(e.message, true);
  } finally {
    busy = false;
    $("submit").disabled = !sheet;
    $("refresh").disabled = false;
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
  if (hit) return hit.values().next().value || 0;
  const n = sheet.size;
  return frames[view].ids[
    Math.min(n - 1, Math.floor(y * n)) * n + Math.min(n - 1, Math.floor(x * n))
  ];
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
    expand.textContent = full ? "×" : "⛶";
    expand.title = full ? t("恢复三视图") : t("放大此视图");
  };
  section.append(canvas, title, expand);
  canvases[view] = canvas;
  pan[view] = { x: 0, y: 0, zoom: 1 };
  new ResizeObserver(() => draw(view)).observe(section);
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
      sheet: { version: sheet.version, scopes, mode, selected: names(), marks },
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
  }
}
for (const view in views) setup(view);
$("language").onclick = () => {
  english = !english;
  try {
    localStorage.setItem(languageKey, english ? "en" : "zh");
  } catch {
    // Storage is optional in embedded MCP Apps.
  }
  localizeTemplate();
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
      ? t("恢复三视图")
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
$("refresh").onclick = () => reload();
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
    geometry = geometryViewer(
      async (items) =>
        (await call("geometry", { items })).structuredContent.items,
      redraw,
      (message) => status(message, true),
    );
  } catch (e) {
    $("host").textContent = t("图像预览");
    $("host").title = e.message;
  }
  if (local) {
    ready = true;
    await reload([]);
  } else {
    window.addEventListener("message", (e) => {
      if (e.source !== parent || e.data?.jsonrpc !== "2.0") return;
      const msg = e.data;
      if (pending.has(msg.id)) {
        pending.get(msg.id)(msg);
        pending.delete(msg.id);
      }
      if (
        msg.method === "ui/notifications/tool-result" &&
        msg.params?._meta?.sheet
      )
        reload([], mode, msg.params._meta);
      if (msg.method === "ui/resource-teardown") {
        ready = false;
        parent.postMessage({ jsonrpc: "2.0", id: msg.id, result: {} }, "*");
      }
    });
    const init = await rpc("ui/initialize", {
      protocolVersion: "2026-01-26",
      appInfo: { name: "blender-visual", version: "1.1.0" },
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
      if (!sheet && !busy) reload();
    }, 900);
  }
}
let polling = false;
setInterval(async () => {
  if (!ready || !sheet || busy || polling || document.hidden) return;
  polling = true;
  try {
    const result = await call("sheet_revision");
    if (result.structuredContent.revision !== rev && !busy) {
      rev = result.structuredContent.revision;
      await reload();
    }
  } catch (e) {
    status(e.message, true);
  } finally {
    polling = false;
  }
}, 3000);
boot().catch((e) => status(e.message, true));
