// Native Plasticity projections. All coordinates and view boxes are millimetres.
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
  function report(text, suffix = "") {
    message = text;
    detail = suffix;
    $("cad-status").textContent = t(text) + suffix;
    $("cad-status").classList.toggle("error", !!suffix);
  }
  function layout() {
    if (!drawing?.ids.length || !$("cad").clientWidth) return;
    const common = Math.min(
      ...Array.from(panes.values(), (p) => {
        const [, , w, h] = p.data.box;
        return (
          Math.min(p.section.clientWidth / w, p.section.clientHeight / h) * 0.78
        );
      }),
    );
    for (const pane of panes.values()) {
      const { section, svg, data, pan } = pane;
      const [x, y, w, h] = data.box;
      const base = section.classList.contains("full")
        ? 0.78 * Math.min(section.clientWidth / w, section.clientHeight / h)
        : common;
      const scale = base * pan.zoom;
      const width = section.clientWidth / scale,
        height = section.clientHeight / scale;
      svg.setAttribute(
        "viewBox",
        [
          x + (w - width) / 2 - pan.x / scale,
          y + (h - height) / 2 - pan.y / scale,
          width,
          height,
        ].join(" "),
      );
      pane.size.textContent = w.toFixed(2) + " × " + h.toFixed(2) + " mm";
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
    layout();
  }
  function createPane(view) {
    const section = document.createElement("section");
    section.id = "cad-" + view;
    section.innerHTML =
      '<svg xmlns="http://www.w3.org/2000/svg"></svg><span><b></b><small></small></span><button type="button">⛶</button><output></output>';
    const svg = section.querySelector("svg");
    const pane = {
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
      layout();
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
      layout();
    };
    pane.percent.onclick = () => {
      reset(pane);
      layout();
    };
    panes.set(view, pane);
    $("cad").append(section);
    new ResizeObserver(layout).observe(section);
  }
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
  async function refresh(focus = false) {
    const ticket = ++request;
    const ids = sheet.drawn
      .map((i) => sheet.objects[i - 1])
      .filter((obj) => obj.bodyType === "Solid")
      .map((obj) => obj.bodyId);
    report("正在读取 Plasticity…");
    try {
      const data = ids.length
        ? (await call("plasticity_capture", { body_ids: ids }))
            .structuredContent
        : { ids: [], views: {} };
      if (ticket !== request) return;
      if (data.busy) throw Error(t("Plasticity 正在操作，等待完成…"));
      const changed = drawing?.ids.join() !== data.ids.join();
      drawing = data;
      for (const [key, p] of panes) {
        if (changed) reset(p);
        p.data = data.views[key];
        p.svg.replaceChildren();
        p.size.textContent = p.percent.textContent = "";
        if (!p.data) continue;
        const { transform, hidden, visible } = p.data;
        p.svg.innerHTML =
          '<g class="occluded">' + hidden + "</g><g>" + visible + "</g>";
        for (const g of p.svg.children) g.setAttribute("transform", transform);
      }
      layout();
      if (focus) panes.forEach(fit);
      report(
        data.ids.length
          ? "已连接 · 滚轮缩放 · 拖动平移 · F 聚焦"
          : "已连接 · 当前范围没有可见实体",
      );
    } catch (e) {
      if (ticket === request) {
        report("无法更新 · 请检查 Plasticity MCP 连接", " · " + e.message);
        throw e;
      }
    }
  }
  $("hidden-lines").onclick = (e) => {
    const on = !$("cad").classList.toggle("visible-only");
    e.currentTarget.classList.toggle("active", on);
    e.currentTarget.setAttribute("aria-pressed", String(on));
  };
  $("cad-reset").onclick = () => {
    panes.forEach(reset);
    layout();
  };
  translate();
  return {
    refresh,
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
