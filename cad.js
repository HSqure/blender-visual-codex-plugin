// Draft and native projections use millimetres and share the same pane navigation.
function plasticityViewer() {
  const panes = new Map();
  const labels = {
    top: "顶视",
    isometric: "轴测",
    front: "正视",
    right: "右视",
  };
  let drawing,
    active = "front",
    message = "",
    detail = "";
  const emptySelection = new Set();
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function draftView(view) {
    const box = sheet.drawingBoxes[view];
    return { box, sizeMm: box.slice(2), draft: true };
  }

  function preview(pane, x, y, scale) {
    if (!geometry || !pane.data?.draft) return;
    const { canvas, section, view } = pane;
    const w = section.clientWidth,
      h = section.clientHeight;
    if (!w || !h) return;
    const size = sheet.span * scale;
    const ratio = Math.min(devicePixelRatio, Math.sqrt(5000000 / (w * h)));
    canvas.width = Math.ceil(w * ratio);
    canvas.height = Math.ceil(h * ratio);
    const ctx = canvas.getContext("2d");
    ctx.scale(ratio, ratio);
    const bounds = {
      w,
      h,
      size,
      left: -x * scale - size / 2,
      top: -y * scale - size / 2,
      distance: sheet.span * 1.3,
      draft: true,
      hidden: !$("cad").classList.contains("visible-only"),
    };
    canvas.hidden = !geometry.render(view, bounds, emptySelection, ctx);
  }
  function report(text, suffix = "") {
    message = text;
    detail = suffix;
    $("cad-status").textContent = t(text) + suffix;
    $("cad-status").classList.toggle("error", suffix.startsWith(" · "));
  }
  function updateDetail(pane, scale) {
    if (pane.detailScale === scale) return;
    pane.detailScale = scale;
    // Approximate pixel spacing per feature. A crowded overview needs lighter
    // strokes than a single part shown at the same physical scale.
    const [w, h] = pane.data.sizeMm;
    const spacing =
      scale * Math.sqrt((w * h) / Math.max(1, pane.data.features ?? 1));
    const detail = Math.min(1, Math.max(0, (spacing - 1) / 7));
    pane.svg.style.setProperty("--visible-weight", 0.87 + 0.58 * detail);
    pane.svg.style.setProperty("--hidden-weight", 0.68 + 0.32 * detail);
    pane.svg.style.setProperty("--hidden-opacity", 0.38 + 0.62 * detail);
    // Screen-space size, not a zoom percentage: a tiny part framed on its own
    // needs the same detail as a large assembly filling a much bigger window.
    for (const band of pane.bands) {
      const px = scale * band.span;
      const start = band.hidden ? 4 : 0.65;
      const end = band.hidden ? 12 : 2.6;
      const t = Math.max(0, Math.min(1, (px - start) / (end - start)));
      const level = Math.round(16 * t * t * (3 - 2 * t));
      if (band.level === level) continue;
      band.level = level;
      band.node.style.display = level ? "" : "none";
      band.node.style.strokeOpacity = level / 16;
    }
  }
  function layout(only) {
    if (
      !drawing?.ids.length ||
      !isDrawing() ||
      drawing.scene !== sheet.drawingRevision ||
      !$("cad").clientWidth
    )
      return;
    const common = Math.min(
      ...Array.from(panes.values(), (p) => {
        const [, , w, h] = p.data.box;
        return (
          Math.min(p.section.clientWidth / w, p.section.clientHeight / h) * 0.78
        );
      }),
    );
    for (const pane of panes.values()) {
      if (only && only !== pane) continue;
      const { section, svg, data, pan } = pane;
      const [x, y, w, h] = data.box;
      const base = section.classList.contains("full")
        ? 0.78 * Math.min(section.clientWidth / w, section.clientHeight / h)
        : common;
      const scale = base * pan.zoom;
      const width = section.clientWidth / scale,
        height = section.clientHeight / scale;
      const left = x + (w - width) / 2 - pan.x / scale;
      const top = y + (h - height) / 2 - pan.y / scale;
      svg.setAttribute("viewBox", [left, top, width, height].join(" "));
      if (data.draft) preview(pane, left, top, scale);
      else updateDetail(pane, scale);
      pane.size.textContent = data.draft
        ? pane.canvas.hidden
          ? ""
          : t("预览")
        : w.toFixed(2) + " × " + h.toFixed(2) + " mm";
      pane.percent.textContent = Math.round(pan.zoom * 100) + "%";
      pane.base = base;
    }
  }
  function reset(pane) {
    pane.pan = { zoom: 1, x: 0, y: 0 };
  }
  function fit(pane) {
    if (!pane.data || !pane.base) return;
    const [w, h] = pane.data.sizeMm;
    pane.pan = {
      x: 0,
      y: 0,
      zoom:
        (0.8 *
          Math.min(
            pane.section.clientWidth / w,
            pane.section.clientHeight / h,
          )) /
        pane.base,
    };
    layout(pane);
  }
  function createPane(view) {
    const section = document.createElement("section");
    section.id = "cad-" + view;
    section.innerHTML =
      '<canvas hidden></canvas><svg xmlns="http://www.w3.org/2000/svg"></svg><span><b></b><small></small></span><button type="button">⛶</button><output></output>';
    const svg = section.querySelector("svg");
    const pane = {
      view,
      canvas: section.querySelector("canvas"),
      section,
      svg,
      expand: section.querySelector("button"),
      title: section.querySelector("b"),
      size: section.querySelector("small"),
      percent: section.querySelector("output"),
    };
    reset(pane);
    pane.expand.onclick = () => {
      active = view;
      const full = toggleFull(section);
      pane.expand.textContent = full ? "×" : "⛶";
      pane.expand.title = t(full ? "恢复四视图" : "放大此视图");
    };
    svg.onpointerenter = () => {
      active = view;
    };
    svg.onwheel = (e) => {
      e.preventDefault();
      const rect = svg.getBoundingClientRect(),
        p = pane.pan;
      const zoom = Math.max(
        0.05,
        Math.min(
          1e6,
          p.zoom *
            Math.exp(
              -Math.max(
                -240,
                Math.min(240, e.deltaY * (e.deltaMode ? 16 : 1)),
              ) * 0.002,
            ),
        ),
      );
      const ratio = zoom / p.zoom;
      p.x =
        p.x * ratio + (e.clientX - rect.left - rect.width / 2) * (1 - ratio);
      p.y =
        p.y * ratio + (e.clientY - rect.top - rect.height / 2) * (1 - ratio);
      p.zoom = zoom;
      layout(pane);
    };
    svg.oncontextmenu = (e) => e.preventDefault();
    svg.onpointerdown = (e) => {
      active = view;
      svg.setPointerCapture(e.pointerId);
    };
    svg.onpointermove = (e) => {
      if (!svg.hasPointerCapture(e.pointerId)) return;
      pane.pan.x += e.movementX;
      pane.pan.y += e.movementY;
      layout(pane);
    };
    pane.percent.onclick = () => {
      reset(pane);
      layout(pane);
    };
    panes.set(view, pane);
    $("cad").append(section);
    resize.observe(section);
  }
  const resize = new ResizeObserver(() => layout());
  for (const key in labels) createPane(key);

  let request = 0;
  function translate() {
    for (const [view, p] of panes) {
      p.title.textContent = t(labels[view]);
      p.expand.title = t(
        p.section.classList.contains("full") ? "恢复四视图" : "放大此视图",
      );
    }
    report(message, detail);
  }
  function cancel() {
    request++;
  }

  // The server schedules once per scene/scope and replies immediately, including
  // while a different pane or a previous scope is still generating its linework.
  async function refine(ticket, scene, ids) {
    const current = () => ticket === request && isDrawing();
    try {
      // Do not start an expensive native export for a momentary mode switch.
      await delay(180);
      let result;
      const started = performance.now();
      while (current()) {
        if (performance.now() - started > 105000)
          throw Error(t("宿主响应超时"));
        result = (await call("plasticity_capture", { body_ids: ids, scene }))
          .structuredContent;
        if (!current()) return;
        if (result.stale) {
          report("模型已更改，等待更新");
          return;
        }
        if (result.busy) {
          report("Plasticity 正在操作，等待完成…");
          await delay(1500);
          continue;
        }
        if (!result.pending) break;
        await delay(550);
      }
      if (!current()) return;
      const job = result.revision;
      const first =
        Array.from(panes.values()).find((p) =>
          p.section.classList.contains("full"),
        ) ?? panes.get(active);
      const order = [
        first,
        ...Array.from(panes.values()).filter((p) => p !== first),
      ];
      for (const p of order) {
        if (!p.data.draft) continue;
        let text = "";
        for (;;) {
          if (!current()) return;
          const part = (
            await call("plasticity_capture", {
              body_ids: [],
              job,
              view: p.view,
              offset: text.length,
            })
          ).structuredContent;
          if (!current()) return;
          if (part.revision !== job || !part.part)
            throw Error("Invalid drawing chunk");
          text += part.part;
          if (!part.more) break;
        }
        const stream = new Blob([
          Uint8Array.from(atob(text), (c) => c.charCodeAt(0)),
        ])
          .stream()
          .pipeThrough(new DecompressionStream("deflate"));
        const data = await new Response(stream).json();
        if (!current()) return;
        const { transform, hidden, visible } = data;
        p.svg.innerHTML =
          '<g class="occluded">' + hidden + "</g><g>" + visible + "</g>";
        for (const g of p.svg.children) g.setAttribute("transform", transform);
        p.bands = Array.from(
          p.svg.querySelectorAll("g[data-span]"),
          (node) => ({
            node,
            span: Number(node.dataset.span),
            hidden: node.parentElement.classList.contains("occluded"),
          }),
        );
        p.detailScale = null;
        p.data = {
          box: data.box,
          sizeMm: data.sizeMm,
          features: data.features,
        };
        p.canvas.hidden = true;
        layout();
        const done = order.filter((p) => !p.data.draft).length;
        report("正在加载原生线稿", " " + done + "/" + order.length);
        await delay(0);
      }
      if (current()) report("已连接 · 滚轮缩放 · 拖动平移 · F 聚焦");
    } catch (e) {
      if (!current()) return;
      const hasView = Array.from(panes.values()).some(
        (p) => !p.data?.draft || !p.canvas.hidden,
      );
      report(
        hasView
          ? "原生线稿暂不可用，已保留预览 · 点击刷新重试"
          : "无法生成原生线稿 · 点击刷新重试",
        " · " + e.message,
      );
    }
  }

  function refresh() {
    const ticket = ++request;
    const solids = sheet.drawn
      .map((i) => sheet.objects[i - 1])
      .filter((obj) => obj.bodyType === "Solid");
    const ids = solids.map((obj) => obj.bodyId);
    const scene = sheet.drawingRevision;
    if (!scene || !sheet.drawingBoxes) {
      report("请重启 Codex 以加载新版线稿服务");
      return;
    }
    const changed =
      drawing?.ids.join() !== ids.join() ||
      drawing?.windowId !== sheet.windowId;
    if (changed || drawing.scene !== scene) {
      drawing = { ids, scene, windowId: sheet.windowId };
      for (const [key, p] of panes) {
        if (changed) reset(p);
        p.data = ids.length ? draftView(key) : null;
        p.bands = [];
        p.svg.replaceChildren();
        p.canvas.hidden = true;
        p.size.textContent = p.percent.textContent = "";
      }
    }
    if (!ids.length) {
      report("已连接 · 当前范围没有可见实体");
      return;
    }
    layout();
    if (Array.from(panes.values()).every((p) => !p.data.draft)) {
      report("已连接 · 滚轮缩放 · 拖动平移 · F 聚焦");
      return;
    }
    report(
      Array.from(panes.values()).some((p) => !p.canvas.hidden)
        ? "快速预览 · 正在生成原生线稿…"
        : "正在生成原生线稿…",
    );
    void refine(ticket, scene, ids);
  }
  $("hidden-lines").onclick = (e) => {
    const on = !$("cad").classList.toggle("visible-only");
    e.currentTarget.classList.toggle("active", on);
    e.currentTarget.setAttribute("aria-pressed", String(on));
    layout();
  };
  $("cad-reset").onclick = () => {
    panes.forEach(reset);
    layout();
  };
  translate();
  return {
    refresh,
    cancel,
    redraw: layout,
    translate,
    fitAll: () => panes.forEach(fit),
    key(e) {
      if (e.key === "Escape") $("cad").querySelector(".full button")?.click();
      if (
        !e.ctrlKey &&
        !e.altKey &&
        !e.metaKey &&
        (e.code === "KeyF" || e.code === "NumpadDecimal")
      )
        fit(panes.get(active));
    },
  };
}
