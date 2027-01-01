/* 华夏星河 · 交互逻辑 v2：图谱可视化 / 时空漫游 / 图谱问答
   P0+P1 教学化改造：状态路由、无障碍、性能节流、多轮对话、安全设置 */
"use strict";

/* ═══════════ 公共（BY_ID / ADJ / fmtYear / answer / retrieveContext 由 qa.js 提供） ═══════════ */
const DEG = {};
ENTITIES.forEach(e => DEG[e.id] = ADJ[e.id].length);
const TYPE_NAME = { person: "人物", event: "事件", place: "地点", work: "典籍" };
const TYPE_COLOR = { person: "#d4a24e", event: "#c65f52", place: "#58a18f", work: "#9a86c8" };
const REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ── M8 视觉令牌（visual.js）───────────────────────────────
   颜色=时代、形状=类型、屏幕恒定尺寸；这里只做取值，不再自己写死颜色。
   时代色与类型色是两条通道：TYPE_COLOR 仍供详情列表的小圆点用，
   COLOR_OF 才是画布填充色。 */
const VIZ = window.VIZ;
const ERA_OF = {}, COLOR_OF = {};
ENTITIES.forEach(e => { ERA_OF[e.id] = VIZ.eraOf(e); COLOR_OF[e.id] = VIZ.colorOf(e); });
let filterEra = "all";

function $(id) { return document.getElementById(id); }
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
function entityYears(e) {
  if (e.type === "person") return lifeSpan(e);
  if (e.type === "event") return (typeof evYears === "function") ? evYears(e) : fmtYear(e.year);
  if (e.type === "work") return (e.dynasty || "年代待考") + (e.year != null ? "（约" + fmtYear(e.year) + "）" : "");
  return e.lat.toFixed(1) + "°N, " + e.lng.toFixed(1) + "°E";
}

/* ── 全局状态与 hash 路由 ── */
const state = { view: "graph", focusId: null, focusYear: null, start: -600, end: -100 };
let hashLock = false;
let hashSuppress = false; // P2-3: select(push:true) 时，抑制 setWindow→renderRoam 的 replaceState，避免覆盖上一条历史
/* hash 深链：#/entity/p12?view=roam&start=..&end=.. ；兼容旧版 #view=..&focus=.. */
function buildHash() {
  const q = [];
  if (state.view !== "graph") q.push("view=" + state.view);
  if (state.view === "roam") q.push("start=" + state.start, "end=" + state.end);
  const qs = q.length ? "?" + q.join("&") : "";
  return state.focusId ? "#/entity/" + state.focusId + qs : "#/view/" + state.view + qs;
}
function updateHash(push) {
  if (hashSuppress && !push) return;
  const h = buildHash();
  if (push && h === location.hash) return;
  if (push) {
    // P2-3：select() 里 setWindow→renderRoam 已 replaceState 为同一 hash；若仍用
    // location.hash 赋值会因 hash 相同而不新增条目。显式 pushState，保证每次
    // 用户叙事点击都恰好产生一条历史记录（popstate/hashchange 由浏览器回退触发）。
    history.pushState(null, "", h);
  } else {
    history.replaceState(null, "", h);
  }
}
function parseHash() {
  const out = { view: "graph", focusId: null, start: null, end: null };
  const h = location.hash.replace(/^#/, "");
  if (!h) return out;
  let pathPart = h, query = "";
  const qi = h.indexOf("?");
  if (qi >= 0) { pathPart = h.slice(0, qi); query = h.slice(qi + 1); }
  const kv = {};
  const eat = s => s.split("&").forEach(p => { const [k, v] = p.split("="); if (k) kv[k] = decodeURIComponent(v || ""); });
  if (query) eat(query);
  if (pathPart.includes("=")) { eat(pathPart); pathPart = ""; } // 旧链接
  const me = pathPart.match(/^\/entity\/([A-Za-z0-9]+)/);
  if (me) out.focusId = me[1];
  const mv = pathPart.match(/^\/view\/([a-z]+)/);
  if (mv) out.view = mv[1];
  if (kv.view) out.view = kv.view;
  if (kv.focus) out.focusId = kv.focus;
  if (kv.start != null && kv.end != null && isFinite(+kv.start) && isFinite(+kv.end)) {
    out.start = clamp(Math.round(+kv.start), T_MIN, T_MAX);
    out.end = clamp(Math.round(+kv.end), T_MIN, T_MAX);
    if (out.start > out.end - 20) out.start = out.end - 20;
  }
  if (!["graph", "roam", "chronicle", "chat"].includes(out.view)) out.view = "graph";
  if (out.focusId && !BY_ID[out.focusId]) out.focusId = null;
  return out;
}
function applyHash(h) {
  if (h.start != null) {
    state.start = h.start; state.end = h.end;
    tStart.value = h.start; tEnd.value = h.end;
  }
  switchView(h.view, false);
  if (h.focusId) {
    if (h.view === "roam") restoreRoamNarrative(h.focusId);
    else {
      select(h.focusId, { drawer: false, moveTime: false, push: false });
      centerOn(h.focusId);
    }
  } else {
    state.focusId = null;
    updateMarkerHighlight();
    updateFocusCursor();
    const ring = $("focus-ring");
    if (ring) ring.classList.add("hidden");
    state.relIds = [];
    window.__ROAM_REL = [];
    if (window.Roam3D && Roam3D.setRelHighlight) Roam3D.setRelHighlight([]);
    if (drawer.classList.contains("open")) closeDrawer();
    if (typeof markRelationUI === "function") markRelationUI();
    if (state.view === "roam" && typeof updateLinkCard === "function") updateLinkCard();
    // switchView(h.view,false) 的 renderRoam 可能已用旧的 focusId 写入过 hash；清空后写回真实 hash。
    updateHash(false);
    if (state.view === "graph") { visSet = visibleNodes(); drawGraph(); }
  }
}
window.addEventListener("hashchange", () => {
  if (hashLock) return;
  const h = parseHash();
  // 与当前状态一致（多为程序化 push 的回声）则跳过，避免重复应用
  const sameWindow = h.start == null
    ? (h.view !== "roam" || state.view !== "roam")
    : (h.start === state.start && h.end === state.end);
  if (h.focusId === state.focusId && h.view === state.view && sameWindow) return;
  hashLock = true;
  applyHash(h);
  hashLock = false;
});

/* ── 全局选中唯一入口：状态只存 id ── */
function entityYearOf(e) {
  if (!e) return null;
  if (e.type === "event") return e.year;
  if (e.type === "person") {
    if (e.birth != null && e.death != null) return Math.round((e.birth + e.death) / 2);
    if (e.death != null) return e.death;
    if (e.birth != null) return e.birth;
    return null;
  }
  if (e.type === "work") {
    if (e.year != null) return e.year;
    const dn = (e.dynasty || "").split("—")[0];
    const d = DYNASTIES.find(x => x.name === dn);
    return d ? Math.round((d.start + d.end) / 2) : null;
  }
  return null;
}
function select(id, opts = {}) {
  const e = BY_ID[id];
  if (!e) return;
  state.focusId = id;
  if (opts.depth != null) {
    focusDepth = opts.depth;
    $("focus-depth").value = String(focusDepth);
  }
  const y = entityYearOf(e);
  state.focusYear = y;
  if (y != null && opts.moveTime !== false) {
    // A. 焦点年唯一来源：选中实体即以该年平移时间窗（保持当前窗宽），使 中点=选中年=卡片焦点年
    const s = +tStart.value, en = +tEnd.value, w = Math.max(20, en - s);
    // P2-3：用户主动选择（push!==false）时，先不让 setWindow→renderRoam 的
    // replaceState 改写当前历史项；稍后 updateHash(true) 会新增完整条目。
    const wantPush = opts.push !== false;
    if (wantPush) hashSuppress = true;
    try { centerRoamWindow(y, w); }
    finally { if (wantPush) hashSuppress = false; }
  }
  // P2：事件/人物选中后，沿“年份 → 朝代 → 地形位置”链路聚焦
  if (state.view === "roam" &&
      opts.moveTime !== false &&
      e.lng != null && e.lat != null &&
      window.Roam3D &&
      typeof Roam3D.focusEntity === "function") {
    const narrativeId = id;
    requestAnimationFrame(() => {
      if (state.view !== "roam" ||
          state.focusId !== narrativeId ||
          !Roam3D.active) return;
      try {
        Roam3D.focusEntity(narrativeId);
      } catch (err) {
        console.warn("[app] narrative focus failed", err);
      }
    });
  }
  updateMarkerHighlight();
  updateFocusCursor();
  if (state.view === "roam") updateLinkCard();
  // V20/P2：轻量关系高亮——取现有 ADJ 关联对象（优先人物），同步 3D 光环 / 右列表 / 时间轴；不新建数据
  const relLinks = typeof ADJ !== "undefined" && ADJ[id]
    ? ADJ[id].map(a => a.other).filter(o => BY_ID[o])
    : [];
  const relPeople = relLinks.filter(o => BY_ID[o].type === "person");
  state.relIds = [...new Set([...relPeople, ...relLinks])].slice(0, 4);
  window.__ROAM_REL = state.relIds;
  if (window.Roam3D && Roam3D.setRelHighlight) Roam3D.setRelHighlight(state.relIds);
  markRelationUI();
  if (state.view === "graph") {
    visSet = visibleNodes();
    $("graph-empty").classList.toggle("hidden", visSet.size > 0);
    alpha = Math.max(alpha, 0.2);
    kickGraph();
  }
  updateHash(opts.push !== false);
}
function openRoamNarrative(id, source) {
  if (!BY_ID[id]) return;
  const wasRoam = state.view === "roam";
  if (!wasRoam) switchView("roam", true);
  select(id, {
    source: source || "roam-link",
    depth: 1,
    moveTime: true,
    push: wasRoam
  });
  openDetail(id);
}
function restoreRoamNarrative(id) {
  const e = BY_ID[id];
  if (!e) return;
  // 历史回退只替换当前状态，不新增历史项。
  select(id, { source: "history", depth: 1, moveTime: false, push: false });
  openDetail(id);
  if (e.lng == null || e.lat == null || !window.Roam3D || typeof Roam3D.focusEntity !== "function") return;
  let tries = 0;
  const restoreCamera = () => {
    if (state.view !== "roam" || state.focusId !== id || tries++ > 20) return;
    if (Roam3D.active) {
      try { Roam3D.focusEntity(id); }
      catch (err) { console.warn("[app] history camera restore failed", err); }
      return;
    }
    setTimeout(restoreCamera, 100);
  };
  restoreCamera();
}
function clearSelect() {
  state.focusId = null;
  state.focusYear = null;
  updateMarkerHighlight();
  updateFocusCursor();
  if (state.view === "roam") updateLinkCard();
  state.relIds = []; window.__ROAM_REL = [];
  if (window.Roam3D && Roam3D.setRelHighlight) Roam3D.setRelHighlight([]);
  markRelationUI();
  if (state.view === "graph") { visSet = visibleNodes(); drawGraph(); }
  updateHash(true);
}
function updateMarkerHighlight() {
  markerEls.forEach((m, id) => {
    const hot = id === state.focusId;
    if (m.kind === "person") {
      m.shape.setAttribute("stroke", hot ? "#ffd98a" : "#16120d");
      m.shape.setAttribute("stroke-width", hot ? 2.5 : 1);
      m.shape.setAttribute("r", hot ? 6.5 : 4.5);
    } else {
      m.shape.setAttribute("stroke", hot ? "#ffd98a" : (m.kind === "place" ? "none" : "#16120d"));
      m.shape.setAttribute("stroke-width", hot ? 2.5 : 1);
    }
  });
}
function markRelationUI() {
  const ids = new Set(state.relIds || []);
  const origin = state.focusId && BY_ID[state.focusId];
  const list = document.getElementById("roam-list");
  const eventsHost = document.getElementById("roam-events");
  let pathHint = document.getElementById("rel-path-hint");
  if (list && eventsHost) {
    if (!pathHint) {
      pathHint = document.createElement("div");
      pathHint.id = "rel-path-hint";
      pathHint.className = "rel-path-hint";
      pathHint.setAttribute("role", "group");
      pathHint.setAttribute("aria-label", "当前实体的关联路径");
      list.insertBefore(pathHint, eventsHost);
    }
    const targets = [...ids].map(id => BY_ID[id]).filter(Boolean);
    const visible = !!origin && targets.length > 0;
    // 同一组关系重绘时保留原生按钮和键盘焦点。
    const key = visible ? [origin.id, ...targets.map(t => t.id)].join("/") : "";
    const changed = pathHint.dataset.path !== key;
    if (changed) {
      pathHint.dataset.path = key;
      pathHint.replaceChildren();
    }
    if (visible && changed) {
      const label = document.createElement("span");
      label.className = "rel-path-label";
      label.textContent = `路径：${origin.name} → `;
      pathHint.appendChild(label);
      targets.forEach((target, i) => {
        const link = document.createElement("button");
        link.type = "button";
        link.className = "rel-path-link";
        link.dataset.id = target.id;
        link.textContent = target.name;
        link.setAttribute("aria-label", `从${origin.name}打开关联${target.name}`);
        link.addEventListener("click", () => {
          openRoamNarrative(target.id, "rel-path");
        });
        pathHint.appendChild(link);
        if (i < targets.length - 1) {
          pathHint.appendChild(document.createTextNode("、"));
        }
      });
    }
    pathHint.classList.toggle("hidden", !visible);
  }
  // 右列表命中行：.rel-hit + 小“关联”badge（不改点击/抽屉）
  document.querySelectorAll("#roam-events .roam-item").forEach(el => {
    const hit = ids.has(el.dataset.id);
    el.classList.toggle("rel-hit", hit);
    let b = el.querySelector(".rel-badge");
    if (hit && !b) { b = document.createElement("span"); b.className = "rel-badge"; b.textContent = "关联"; el.appendChild(b); }
    else if (!hit && b) b.remove();
    if (hit && b) {
      b.title = origin && BY_ID[el.dataset.id]
        ? `${origin.name} → ${BY_ID[el.dataset.id].name}`
        : "关联";
    }
  });
  // 时间轴关系细标（最多4）
  let layer = document.getElementById("rel-ticks");
  if (layer) layer.remove();
  const tl = document.getElementById("timeline");
  if (tl && ids.size) {
    layer = document.createElement("div"); layer.id = "rel-ticks"; layer.className = "rel-ticks"; layer.setAttribute("aria-hidden", "true");
    [...ids].slice(0, 4).forEach(oid => {
      const o = BY_ID[oid]; if (!o) return; const y = entityYearOf(o); if (y == null) return;
      const t = document.createElement("span"); t.className = "rel-tick"; t.style.left = pct(y) + "%"; t.title = origin ? `${origin.name} → ${o.name}` : "关联：" + o.name;
      layer.appendChild(t);
    });
    tl.appendChild(layer);
  }
}
function updateFocusCursor() {
  const el = $("focus-cursor");
  if (!el) return;
  // A：焦点线 = 窗口中点，常显；HUD/卡片/疆域/标记共用同一中点
  const s = +tStart.value, en = +tEnd.value;
  const mid = Math.round((s + en) / 2);
  el.classList.remove("hidden");
  el.style.left = pct(mid) + "%";
  const entity = state.focusId && BY_ID[state.focusId];
  $("fc-year").textContent = mid === 0 ? fmtYear(mid) : fmtShort(mid) + "年";
  $("fc-name").textContent = entity ? "· " + entity.name : "";
  $("fc-name").title = entity ? entity.name : "";
  el.title = "焦点年（时间窗中点）：" + fmtYear(mid);
}
$("copy-link").addEventListener("click", async () => {
  updateHash();
  const btn = $("copy-link");
  try {
    await navigator.clipboard.writeText(location.href);
    btn.textContent = "已复制 ✓";
  } catch (e) {
    const ta = document.createElement("textarea");
    ta.value = location.href; document.body.appendChild(ta);
    ta.select(); document.execCommand("copy"); ta.remove();
    btn.textContent = "已复制 ✓";
  }
  setTimeout(() => { btn.textContent = "复制链接"; }, 1500);
});
$("projector-toggle").addEventListener("click", () => {
  const on = document.body.classList.toggle("projector");
  $("projector-toggle").setAttribute("aria-pressed", String(on));
  drawGraph();             // 投影下标签字号/边宽要重算，canvas 不吃 CSS
  syncLegend();
  announceGraph();
});
$("fullscreen-btn").addEventListener("click", () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen().catch(() => {});
});

/* ── v16 漫游布局接线：更多菜单 / 列表浮层 / 沉浸模式（不触碰时间轴与抽屉逻辑） ── */
(function () {
  const moreBtn = $("more-btn"), moreMenu = $("more-menu");
  function closeMore() { moreMenu.classList.add("hidden"); moreBtn.setAttribute("aria-expanded", "false"); }
  moreBtn.addEventListener("click", e => {
    e.stopPropagation();
    if (moreMenu.classList.contains("hidden")) {
      const r = moreBtn.getBoundingClientRect();
      moreMenu.style.left = r.left + "px";
      moreMenu.style.top = (r.bottom + 6) + "px";
      moreMenu.classList.remove("hidden");
      moreBtn.setAttribute("aria-expanded", "true");
    } else closeMore();
  });
  document.addEventListener("click", e => {
    if (!moreMenu.classList.contains("hidden") && !e.target.closest(".more-wrap")) closeMore();
  });
  const list = $("roam-list"), openBtn = $("roam-list-open");
  function setList(open) {
    list.classList.toggle("collapsed", !open);
    list.inert = !open;
    openBtn.classList.toggle("hidden", open);
  }
  $("roam-list-collapse").addEventListener("click", () => {
    setList(false);
    openBtn.focus();
  });
  openBtn.addEventListener("click", () => {
    setList(true);
    list.scrollTop = 0;
    if (!focusRoamPath()) $("roam-list-collapse").focus({ preventScroll: true });
  });
  setList(window.innerWidth >= 1100); // <1100px 默认收起
  $("roam-fullscreen").addEventListener("click", () => $("fullscreen-btn").click());
  // V21：移动端把全屏/沉浸并入"更多"菜单，转发到真实按钮（不重复逻辑）
  const mf = $("more-fullscreen"); if (mf) mf.addEventListener("click", () => $("roam-fullscreen").click());
  const mi = $("more-immersive"); if (mi) mi.addEventListener("click", () => $("immersive-btn").click());
  const mr = $("more-reset"); if (mr) mr.addEventListener("click", () => $("time-reset-btn").click()); // V21.1 ≤350：全时段并入更多
  // V55 手机端：地形面板默认折叠，开关展开
  const tpToggle = $("tp-toggle");
  if (tpToggle) tpToggle.addEventListener("click", () => {
    const tp = $("terrain-panel"); if (!tp) return;
    const open = tp.classList.toggle("open");
    tpToggle.setAttribute("aria-expanded", String(open));
    tpToggle.textContent = open ? "图层 ▴" : "图层 ▾";
  });
  const immBtn = $("immersive-btn");
  function setImmersive(on) {
    document.body.classList.toggle("immersive", on);
    immBtn.setAttribute("aria-pressed", String(on));
    closeMore();
    requestAnimationFrame(() => { if (window.Roam3D) Roam3D.resize(); });
  }
  immBtn.addEventListener("click", () => setImmersive(!document.body.classList.contains("immersive")));
  $("immersive-exit").addEventListener("click", () => setImmersive(false));
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && document.body.classList.contains("immersive")) setImmersive(false);
  });
  // 容器尺寸变化（沉浸/断点/窗口）→ 重设画布分辨率，禁止 CSS 拉伸
  if (window.ResizeObserver) {
    new ResizeObserver(() => {
      closeMore();
      if (state.view === "roam" && window.Roam3D) Roam3D.resize();
    }).observe(document.querySelector(".map-wrap"));
  }
})();

/* ── 视图切换（离开 roam 停止播放） ── */
const tabs = $("tabs");
function switchView(name, push) {
  if (state.view === "roam" && name !== "roam") stopPlay();
  state.view = name;
  // 先建立用户主动切换产生的历史项，避免 renderRoam 的 replaceState 覆盖旧项。
  if (push) updateHash(true);
  tabs.querySelectorAll(".tab").forEach(b => {
    const on = b.dataset.view === name;
    b.classList.toggle("active", on);
    b.setAttribute("aria-selected", String(on));
  });
  document.querySelectorAll(".view").forEach(v => v.classList.toggle("active", v.id === "view-" + name));
  if (name === "graph") { visSet = visibleNodes(); resizeGraph(); drawGraph(); }
  if (name === "roam") { loadTerritories(); if (window.Roam3D) { Roam3D.ensure(); Roam3D.kick(); } renderRoam(true); requestAnimationFrame(buildEventRow); }
  if (!push) updateHash(false);
}
tabs.addEventListener("click", e => {
  const b = e.target.closest(".tab");
  if (b) switchView(b.dataset.view, true);
});
tabs.addEventListener("keydown", e => {
  if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
  const order = ["graph", "roam", "chronicle", "chat"];
  const i = order.indexOf(state.view);
  const next = order[(i + (e.key === "ArrowRight" ? 1 : order.length - 1)) % order.length];
  switchView(next, true);
  $("tab-" + next).focus();
  e.preventDefault();
});

/* ── 焦点陷阱（抽屉/弹窗通用） ── */
function trapFocus(container, e) {
  if (e.key !== "Tab") return;
  const items = [...container.querySelectorAll("button, input, select, [tabindex]:not([tabindex='-1'])")].filter(el => !el.disabled && el.offsetParent !== null);
  if (!items.length) return;
  const first = items[0], last = items[items.length - 1];
  if (e.shiftKey && document.activeElement === first) { last.focus(); e.preventDefault(); }
  else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
}

/* ── 详情抽屉 ── */
const drawer = $("drawer"), drawerMask = $("drawer-mask");
let drawerReturnFocus = null;
function focusRoamPath() {
  if (state.view !== "roam" || !state.focusId) return false;
  const list = $("roam-list");
  const link = list.querySelector(".rel-path-link");
  if (!link || !list.getClientRects().length) return false;
  if (list.inert) $("roam-list-open").focus();
  else {
    list.scrollTop = 0;
    link.focus();
  }
  return true;
}
function closeDrawer(toPath = false) {
  drawer.classList.remove("open");
  drawerMask.classList.remove("show");
  drawer.inert = true;
  const prev = drawerReturnFocus;
  drawerReturnFocus = null;
  if (toPath && focusRoamPath()) return;
  if (prev && prev !== document.body && !prev.closest("[inert]") && prev.getClientRects().length) prev.focus();
  else $("tab-" + state.view).focus();
}
$("drawer-close").addEventListener("click", () => closeDrawer(true));
drawerMask.addEventListener("click", () => closeDrawer(true));
drawer.addEventListener("keydown", e => {
  if (e.key === "Escape") { closeDrawer(true); e.stopPropagation(); }
  trapFocus(drawer, e);
});

function openDetail(id) {
  const e = BY_ID[id];
  if (!e) return;
  if (!drawer.classList.contains("open")) drawerReturnFocus = document.activeElement;
  const years = entityYears(e);
  const rels = ADJ[id].slice().sort((a, b) => (a.dir === "out" ? 0 : 1) - (b.dir === "out" ? 0 : 1));
  const relHtml = rels.map(a => {
    const o = BY_ID[a.other];
    const relLabel = a.dir === "out"
      ? `${e.name} → ${o.name}${typeof a.r === "string" ? `：${a.r}` : ""}`
      : `${o.name} → ${e.name}${typeof a.r === "string" ? `：${a.r}` : ""}`;
    return `<div class="d-rel" data-id="${o.id}" role="button" tabindex="0"
      aria-label="${esc(relLabel)}" title="${esc(relLabel)}">
      <span class="r-dir">${a.dir === "out" ? "→" : "←"}</span><span class="r-label">${esc(a.r)}</span>
      <span class="r-target" style="color:${TYPE_COLOR[o.type]}">${esc(o.name)}</span></div>`;
  }).join("");
  $("drawer-body").innerHTML = `
    <span class="d-type ${e.type}">${TYPE_NAME[e.type]}</span>
    <div class="d-name">${esc(e.name)}</div>
    <div class="d-years">${esc(years)}</div>
    ${e.tags ? `<div class="d-tags">身份：${esc(e.tags.join(" / "))}</div>` : ""}
    <div class="d-desc">${esc(e.desc)}</div>
    ${e.note ? `<div class="d-note">⚠ ${esc(e.note)}${e.source ? "（来源：" + esc(e.source) + "）" : ""}</div>` : ""}
    <div class="d-rel-title">${esc(e.name)} → 图谱关联（${rels.length}）</div>
    ${relHtml || '<div class="roam-none">暂无关联</div>'}
    <div class="d-actions">
      <button id="d-focus">在图谱中定位</button>
      <button id="d-roam">看他的时代</button>
      <button id="d-ask">问 AI</button>
    </div>`;
  $("drawer-body").querySelectorAll(".d-rel").forEach(el => {
    el.addEventListener("click", () => { openRoamNarrative(el.dataset.id, "drawer"); });
    el.addEventListener("keydown", ev => {
      if (ev.key !== "Enter" && ev.key !== " " && ev.key !== "Spacebar") return;
      ev.preventDefault();
      openRoamNarrative(el.dataset.id, "drawer");
    });
  });
  $("d-focus").addEventListener("click", () => { closeDrawer(); focusNode(id); });
  $("d-roam").addEventListener("click", () => {
    let s, t;
    if (e.type === "person") {
      // 仅一端有纪年时，以已知年为中心。两端都缺失则保持当前窗口。
      s = e.birth ?? e.death;
      t = e.death ?? e.birth;
      s = s == null ? +tStart.value : s - 30;
      t = t == null ? +tEnd.value : t + 30;
    }
    else if (e.type === "event") {
      const r = (typeof evRange === "function") ? evRange(e) : [e.year, e.year];
      s = r[0] - 40; t = r[1] + 40;
    } else { s = +tStart.value; t = +tEnd.value; }
    s = clamp(Math.round(s), T_MIN, T_MAX - 20);
    t = clamp(Math.round(t), s + 20, T_MAX);
    tStart.value = s; tEnd.value = t;
    state.start = s; state.end = t;
    closeDrawer();
    switchView("roam", true);
  });
  $("d-ask").addEventListener("click", () => {
    closeDrawer();
    switchView("chat", true);
    const q = e.type === "event" ? e.name + "的经过和意义"
      : e.type === "work" ? e.name + "的内容和影响"
      : e.type === "place" ? e.name + "的历史沿革"
      : e.name + "的主要事迹和意义";
    const input = $("chat-text");
    input.value = q;
    input.focus();
  });
  drawer.inert = false;
  drawer.classList.add("open");
  drawerMask.classList.add("show");
  $("drawer-close").focus();
}

/* ═══════════ 视图一：力导向图谱 ═══════════ */
const canvas = $("graph-canvas"), ctx = canvas.getContext("2d");
let DPR = Math.min(2, window.devicePixelRatio || 1);
const cam = { scale: 1, ox: 0, oy: 0 };
let hoverId = null;
let filterType = "all", searchText = "", focusDepth = 0;
let matchedIds = new Set();
let alpha = 0;
let graphRAF = null;

/* ── 年代带的纵向分区 ────────────────────────────────────
   有纪年的节点在 [BAND_TOP, BAND_BOT] 里上下浮动，形成「带」；
   地点 / 典籍 / 无纪年人物没有年份，放在轴下方的独立轨道上，
   不参与时间对齐，但横向仍取其关联实体的平均年代，落在有意义的位置。 */
const BAND_TOP = -520, BAND_BOT = 500;
const RAIL_Y = 690;
const AXIS_H = VIZ.AXIS.h;

function nodeYear(e) {
  const y = VIZ.yearOf(e);
  if (y != null) return y;
  if (e.dynasty && VIZ.DYNASTY_ERA[e.dynasty]) {
    const name = VIZ.DYNASTY_ERA[e.dynasty];
    const b = VIZ.CLOCK.bands.find(x => x.name === name);
    if (b) return Math.round((b.from + b.to) / 2);
  }
  return null;
}
const gnodes = ENTITIES.map((e, i) => {
  const y = nodeYear(e);
  const x = y == null ? ((i / ENTITIES.length) - .5) * 1400 : VIZ.yearToX(y);
  const py = y == null ? RAIL_Y + ((i % 5) - 2) * 22 : -60 + ((i % 11) - 5) * 30;
  /* jx：时代列模式下的横向抖动。列宽 190，节点不会叠成一条竖线 */
  const jx = (((i * 37) % 101) / 100 - .5) * 190;
  return { id: e.id, e, x, y: py, vx: 0, vy: 0, r: 6, jx };
});
const GN = {};
gnodes.forEach(n => GN[n.id] = n);
let dragNode = null, panning = false, lastPt = null, moved = false;

/* 无纪年节点的横向锚点：取一阶邻居的平均年份；没有邻居就放中轴 */
function anchorXOf(n) {
  const y = nodeYear(n.e);
  if (y != null) return VIZ.yearToX(y);
  let sum = 0, cnt = 0;
  (ADJ[n.id] || []).forEach(a => {
    const e2 = BY_ID[a.other];
    const y2 = e2 ? nodeYear(e2) : null;
    if (y2 != null) { sum += y2; cnt++; }
  });
  return cnt ? VIZ.yearToX(sum / cnt) : 0;
}

/* 纵向锚点：每个时代内部按度数降序，枢纽贴中轴、末端向两侧铺开。
   带的厚度因此由数据决定，不靠斥力碰运气，也不会摊成一条线。 */
function assignLanes() {
  const groups = new Map();
  gnodes.forEach(n => {
    const k = ERA_OF[n.id] || "中性";
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(n);
  });
  groups.forEach((list, k) => {
    const dated = k !== "中性";
    const top = dated ? BAND_TOP : RAIL_Y - 52;
    const bot = dated ? BAND_BOT : RAIL_Y + 64;
    const step = (bot - top) / Math.max(1, list.length);
    const mid = (top + bot) / 2;
    list.sort((a, b) => (DEG[b.id] || 0) - (DEG[a.id] || 0) || String(a.id).localeCompare(String(b.id)));
    list.forEach((n, i) => {
      const r = Math.ceil(i / 2);
      n.yTarget = mid + (i % 2 ? -1 : 1) * r * step * 0.95;
    });
  });
}
assignLanes();

function neighborsWithin(id, depth) {
  const set = new Set([id]);
  let frontier = [id];
  for (let d = 0; d < depth; d++) {
    const next = [];
    frontier.forEach(cur => ADJ[cur].forEach(a => {
      if (!set.has(a.other)) { set.add(a.other); next.push(a.other); }
    }));
    frontier = next;
  }
  return set;
}
function computeMatched() {
  matchedIds = new Set();
  if (!searchText) return;
  const q = searchText.toLowerCase();
  gnodes.forEach(n => {
    if (n.e.name.toLowerCase().includes(q) ||
      (n.e.alias || []).some(a => a.toLowerCase().includes(q)) ||
      n.e.desc.toLowerCase().includes(q)) matchedIds.add(n.id);
  });
}
function visibleNodes() {
  if (focusDepth > 0 && state.focusId) return filterByEra(neighborsWithin(state.focusId, focusDepth));
  let set;
  if (searchText) {
    set = new Set(matchedIds);
    matchedIds.forEach(id => ADJ[id].forEach(a => set.add(a.other)));
    if (filterType !== "all") {
      set = new Set([...set].filter(id => BY_ID[id].type === filterType || matchedIds.has(id)));
    }
  } else if (filterType !== "all") set = new Set(gnodes.filter(n => n.e.type === filterType).map(n => n.id));
  else set = new Set(gnodes.map(n => n.id));
  /* 时代筛选在图例上点出来：地点/典籍归「中性」，单独一档 */
  return filterByEra(set);
}
function filterByEra(set) {
  if (filterEra === "all") return set;
  return new Set([...set].filter(id => (ERA_OF[id] || "中性") === filterEra));
}
let visSet = visibleNodes();

/* ── 布局三档：年代带 / 时代列 / 自由 ────────────────────
   clockW 把节点横向钉到真实年份，colW 把节点横向钉到时代列，两者互斥；
   切换时权重用 700ms smoothstep 缓动，物理不停，位置自然迁移而不是跳变。 */
let layoutMode = "band";
let clockW = 1, colW = 0;                // 当前权重 0—1
let layoutAnim = null;                   // {t0, fromClock, fromCol, toClock, toCol}
const COL_SPAN = 460;

/* 时代在画布上的横向范围：年代带用真实年份区间，时代列用列宽。
   背景色柱、表头、底部时间轴都走这一个函数，三处才不会错位。 */
function bandX(name) {
  if (colW > 0.5) {
    const cx = eraColumnX(name);
    return { x0: cx - COL_SPAN * 0.42, x1: cx + COL_SPAN * 0.42 };
  }
  return VIZ.bandRange(name);
}

/* 时代列：按时代顺序等距排开，中性（地点/典籍）单独一列放最右 */
function eraColumnX(name) {
  const n = VIZ.ERA_ORDER.length;
  if (!name) return (n - 1) / 2 * COL_SPAN + COL_SPAN * 1.35;
  const i = VIZ.ERA_ORDER.indexOf(name);
  const k = i < 0 ? (n - 1) / 2 : i;
  return (k - (n - 1) / 2) * COL_SPAN;
}

function tick() {
  const N = gnodes.length;
  const cw = clockW, ew = colW;
  for (let i = 0; i < N; i++) {
    const a = gnodes[i];
    for (let j = i + 1; j < N; j++) {
      const b = gnodes[j];
      let dx = a.x - b.x, dy = a.y - b.y;
      let d2 = dx * dx + dy * dy;
      if (d2 < 1) { dx = (Math.random() - .5); dy = (Math.random() - .5); d2 = 1; }
      if (d2 > 90000) continue;
      const f = 1600 / d2 * alpha;
      const d = Math.sqrt(d2);
      const fx = dx / d * f;
      /* 纵向斥力加重：横向已被年份/时代列钉死，多出来的力只能把带撑高，
         否则 3000 年摊平之后整张图会压成一条线。自由布局保持各向同性。 */
      const fy = dy / d * f * (1 + 1.6 * clockW + 1.0 * colW);
      a.vx += fx; a.vy += fy; b.vx -= fx; b.vy -= fy;
    }
  }
  RELATIONS.forEach(rel => {
    const a = GN[rel.s], b = GN[rel.t];
    const dx = b.x - a.x, dy = b.y - a.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    const f = (d - 105) * 0.018 * alpha;
    const fx = dx / d * f, fy = dy / d * f;
    a.vx += fx; a.vy += fy; b.vx -= fx; b.vy -= fy;
  });
  for (let i = 0; i < N; i++) {
    const n = gnodes[i];
    const ty = nodeYear(n.e);
    /* 横向：年代带模式下直接钉到真实年份（位置约束，不是弹簧），
       这样时间轴上的刻度和画布里的节点是严格对齐的 */
    if (cw > 0.001) {
      if (ty == null) {
        n.x += (anchorXOf(n) - n.x) * 0.12 * cw;
        n.vy += (RAIL_Y - n.y) * 0.06 * cw * alpha;
      } else {
        n.x += (VIZ.yearToX(ty) - n.x) * 0.22 * cw;
      }
      n.vx = 0;
    }
    /* 横向：时代列模式钉到各自的列（带固定抖动，列内仍有宽度） */
    if (ew > 0.001) {
      n.x += (eraColumnX(ERA_OF[n.id]) + n.jx - n.x) * 0.18 * ew;
      n.vx = 0;
    }
    /* 纵向：靠向所属时代内的「度数位」（枢纽居中、末端向外） */
    if (cw + ew > 0.001) {
      n.vy += ((n.yTarget == null ? n.y : n.yTarget) - n.y) * 0.022 * (cw + ew) * alpha;
    }
    /* 向心约束只在「自由」模式生效，否则会把年代带压回一点 */
    const free = (1 - cw) * (1 - ew);
    n.vx -= n.x * 0.0035 * free * alpha;
    n.vy -= n.y * 0.0035 * free * alpha;
    if (n === dragNode) { n.vx = 0; n.vy = 0; continue; }
    n.vx *= 0.82; n.vy *= 0.82;
    /* 限速 + 限位：d→0 时斥力会算出上千的瞬时速度，一个节点飞出画布 */
    const sp2 = n.vx * n.vx + n.vy * n.vy;
    if (sp2 > 144) { const k = 12 / Math.sqrt(sp2); n.vx *= k; n.vy *= k; }
    n.x = clamp(n.x + n.vx, -2600, 2600);
    n.y = clamp(n.y + n.vy, ty == null ? RAIL_Y - 130 : -700, ty == null ? RAIL_Y + 150 : 570);
  }
}
for (let i = 0; i < 340; i++) { alpha = 1; tick(); }
alpha = 0;

/* ── 屏幕恒定尺寸 ────────────────────────────────────────
   令牌给的是「屏幕半径」，绘制走世界坐标系，所以要除以 cam.scale。 */
function updateRadii() {
  const s = cam.scale || 1;
  for (let i = 0; i < gnodes.length; i++) gnodes[i].r = VIZ.radiusOf(DEG[gnodes[i].id]) / s;
}

/* ── 聚焦态 150ms 缓动 ─────────────────────────────────── */
let dimNow = 0, dimTarget = 0, dimFrom = 0, dimT0 = 0, dimRAF = null;
function easeDim(target) {
  if (target === dimTarget) return;
  dimFrom = dimNow; dimTarget = target; dimT0 = performance.now();
  if (REDUCED) { dimNow = target; return; }
  if (dimRAF == null) dimRAF = requestAnimationFrame(stepDim);
}
function stepDim(ts) {
  const k = clamp((ts - dimT0) / VIZ.MOTION.hover, 0, 1);
  const e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  dimNow = dimFrom + (dimTarget - dimFrom) * e;
  drawGraph();
  if (k < 1) dimRAF = requestAnimationFrame(stepDim);
  else { dimNow = dimTarget; dimRAF = null; drawGraph(); }
}

/* ── 布局权重 600ms 缓动 ───────────────────────────────── */
let layoutRAF = null;
function setLayout(mode) {
  if (mode === layoutMode) return;
  layoutMode = mode;
  const to = { clock: mode === "band" ? 1 : 0, col: mode === "era" ? 1 : 0 };
  if (REDUCED) { clockW = to.clock; colW = to.col; kickGraph(); return; }
  layoutAnim = { t0: performance.now(), fromClock: clockW, fromCol: colW, toClock: to.clock, toCol: to.col };
  /* 进自由布局时给一点随机初速，否则会沿着刚被钉出来的列缓慢滑开，
     看起来像「还在时代列里」。 */
  if (mode === "force") gnodes.forEach(n => { n.vx += (Math.random() - .5) * 7; n.vy += (Math.random() - .5) * 7; });
  /* 给物理一次完整收敛：alpha 拉满后按 0.985/帧衰减，约 4s 稳定；
     否则 700ms 动画一结束引力就没了，带还没排齐。 */
  alpha = 1;
  if (layoutRAF == null) layoutRAF = requestAnimationFrame(stepLayout);
}
function stepLayout(ts) {
  if (!layoutAnim) { layoutRAF = null; return; }
  const k = clamp((ts - layoutAnim.t0) / VIZ.MOTION.layout, 0, 1);
  const e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  clockW = layoutAnim.fromClock + (layoutAnim.toClock - layoutAnim.fromClock) * e;
  colW = layoutAnim.fromCol + (layoutAnim.toCol - layoutAnim.fromCol) * e;
  if (k >= 1) {
    clockW = layoutAnim.toClock; colW = layoutAnim.toCol; layoutAnim = null;
    fitView();                       // 换形态后重新取景，避免半张图在画布外
  }
  kickGraph();
  if (layoutAnim && !document.hidden) layoutRAF = requestAnimationFrame(stepLayout);
  else layoutRAF = null;
}

/* ── 点击 200ms 扩散环 ─────────────────────────────────── */
let ripple = null, rippleRAF = null;
function startRipple(id) {
  if (REDUCED) return;
  ripple = { id, t0: performance.now() };
  if (rippleRAF == null) rippleRAF = requestAnimationFrame(stepRipple);
}
function stepRipple(ts) {
  if (!ripple) { rippleRAF = null; return; }
  if (ts - ripple.t0 >= VIZ.MOTION.click) { ripple = null; rippleRAF = null; drawGraph(); return; }
  drawGraph();
  rippleRAF = requestAnimationFrame(stepRipple);
}

function fitView() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  /* 底部时间轴是常驻的，取景时先把它扣掉，节点不会压在轴上 */
  const availH = Math.max(140, h - AXIS_H);
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  gnodes.forEach(n => {
    if (!visSet.has(n.id)) return;
    minX = Math.min(minX, n.x); maxX = Math.max(maxX, n.x);
    minY = Math.min(minY, n.y); maxY = Math.max(maxY, n.y);
  });
  if (minX > maxX) return;
  const bw = maxX - minX + 140, bh = maxY - minY + 140;
  cam.scale = Math.min(2, Math.max(0.12, Math.min(w / bw, availH / bh)));
  cam.ox = w / 2 - (minX + maxX) / 2 * cam.scale;
  cam.oy = availH / 2 - (minY + maxY) / 2 * cam.scale;
}
function resizeGraph() {
  const wrap = canvas.parentElement;
  DPR = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.max(1, wrap.clientWidth * DPR);
  canvas.height = Math.max(1, wrap.clientHeight * DPR);
  drawGraph();
}
new ResizeObserver(() => {
  if (state.view === "graph") resizeGraph();
  if (state.view === "roam" && window.Roam3D) Roam3D.resize();
  if (state.view === "roam") requestAnimationFrame(fitRoamPanels);
}).observe(canvas.parentElement);

function nodePath(n) {
  const r = n.r, x = n.x, y = n.y;
  ctx.beginPath();
  if (n.e.type === "event") {
    ctx.moveTo(x, y - r * 1.2); ctx.lineTo(x + r * 1.2, y); ctx.lineTo(x, y + r * 1.2); ctx.lineTo(x - r * 1.2, y); ctx.closePath();
  } else if (n.e.type === "place") {
    const s = r * 0.95;
    ctx.rect(x - s, y - s, s * 2, s * 2);
  } else if (n.e.type === "work") {
    for (let k = 0; k < 6; k++) {
      const a = Math.PI / 6 + k * Math.PI / 3;
      const px = x + Math.cos(a) * r * 1.15, py = y + Math.sin(a) * r * 1.15;
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else {
    ctx.arc(x, y, r, 0, 7);
  }
}
/* 箭头：给终点 + 单位切线，曲线与直线共用；长度按屏幕像素恒定 */
function drawArrow(bx, by, ux, uy, targetR) {
  const tipX = bx - ux * (targetR + 3);
  const tipY = by - uy * (targetR + 3);
  const size = 7 / Math.max(cam.scale, 0.6);
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(tipX - ux * size - uy * size * 0.5, tipY - uy * size + ux * size * 0.5);
  ctx.lineTo(tipX - ux * size + uy * size * 0.5, tipY - uy * size - ux * size * 0.5);
  ctx.closePath();
  ctx.fill();
}

/* ── 标签：胶囊 + 缩放预算 + 网格避让 ─────────────────────
   1) 缩放层级决定本层最多显示几个标签（枢纽优先）；
   2) 选中/悬停/邻居/搜索命中永远优先，其余按度数、再按靠近视口中心排序；
   3) 每个标签在若干候选位里找位置：文字之间永不重叠，
      能避开节点圆点则优先避开，实在挤不下才允许压住圆点（带引线）。 */
const L = VIZ.LABEL;
const NODE_SCREEN_MIN = VIZ.NODE.r1;
const LABEL_FAMILY = "'PingFang SC','Microsoft YaHei',sans-serif";
function labelFontPx() { return Math.round(L.font * (VIZ.isProjector() ? VIZ.PROJECTOR.label : 1)); }
function labelFontStr() { return labelFontPx() + "px " + LABEL_FAMILY; }
function labelLh() { return Math.round(L.lh * (VIZ.isProjector() ? VIZ.PROJECTOR.label : 1)); }
const LABEL_PAD = L.pad;
const LABEL_GAP = L.gap;
const CELL = L.cell;
let labGrid = null, nodeGrid = null, labCols = 0, labRows = 0;
const labelWidths = new Map();

function labelBudget(scale, total) {
  if (scale > L.allAtScale) return total;
  return clamp(Math.round(10 * Math.pow(Math.max(scale, 0.28) / 0.3, 1.6)), 10, 160);
}
function initGrid(w, h) {
  const cols = Math.ceil(w / CELL) + 1, rows = Math.ceil(h / CELL) + 1;
  if (!labGrid || cols !== labCols || rows !== labRows) {
    labCols = cols; labRows = rows;
    labGrid = new Uint8Array(cols * rows);
    nodeGrid = new Uint8Array(cols * rows);
  } else { labGrid.fill(0); nodeGrid.fill(0); }
}
function fillCells(grid, x0, y0, x1, y1) {
  const c0 = clamp(Math.floor(x0 / CELL), 0, labCols - 1), c1 = clamp(Math.floor(x1 / CELL), 0, labCols - 1);
  const r0 = clamp(Math.floor(y0 / CELL), 0, labRows - 1), r1 = clamp(Math.floor(y1 / CELL), 0, labRows - 1);
  for (let r = r0; r <= r1; r++) { const b = r * labCols; for (let c = c0; c <= c1; c++) grid[b + c] = 1; }
}
function blockFree(grid, x0, y0, x1, y1) {
  const c0 = clamp(Math.floor(x0 / CELL), 0, labCols - 1), c1 = clamp(Math.floor(x1 / CELL), 0, labCols - 1);
  const r0 = clamp(Math.floor(y0 / CELL), 0, labRows - 1), r1 = clamp(Math.floor(y1 / CELL), 0, labRows - 1);
  for (let r = r0; r <= r1; r++) { const b = r * labCols; for (let c = c0; c <= c1; c++) if (grid[b + c]) return false; }
  return true;
}
function labelWidth(text) {
  const key = text + "|" + labelFontPx();
  let w = labelWidths.get(key);
  if (w == null) { w = ctx.measureText(text).width; labelWidths.set(key, w); }
  return w;
}
function labelCandidates(nx, ny, nr, bw, bh) {
  const gx = L.grid[0], gy = L.grid[1];
  const out = [];
  for (let row = 0; row < 3; row++) {
    const dy = nr + LABEL_GAP + row * gy;
    out.push({ x: nx - bw / 2, y: ny + dy });
    out.push({ x: nx - bw / 2, y: ny - dy - bh });
  }
  for (let col = 0; col < 2; col++) {
    const dx = nr + LABEL_GAP + 4 + col * gx * 0.5;
    out.push({ x: nx + dx, y: ny - bh / 2 });
    out.push({ x: nx - dx - bw, y: ny - bh / 2 });
  }
  const d = (nr + LABEL_GAP) * 0.72;
  out.push({ x: nx + d, y: ny - d - bh });
  out.push({ x: nx - d - bw, y: ny - d - bh });
  out.push({ x: nx + d, y: ny + d });
  out.push({ x: nx - d - bw, y: ny + d });
  return out;
}

function drawLabels(w, h, views) {
  const { neigh, secondary, dim } = views;
  const searching = searchText.length > 0;
  const scale = cam.scale;
  const BH = labelLh();
  ctx.font = labelFontStr();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  initGrid(w, h);

  /* 1) 节点圆点单独占位 */
  const scr = new Map();
  gnodes.forEach(n => {
    if (!visSet.has(n.id)) return;
    const x = n.x * scale + cam.ox, y = n.y * scale + cam.oy, r = Math.max(n.r * scale, NODE_SCREEN_MIN);
    scr.set(n.id, { x, y, r });
    if (x < -40 || y < -40 || x > w + 40 || y > h + 40) return;
    fillCells(nodeGrid, x - r, y - r, x + r, y + r);
  });

  /* 2) 排序：选中 > 邻居/搜索命中 > 高度数 > 靠近视口中心 */
  const cx = w / 2, cy = h / 2;
  const items = [];
  gnodes.forEach(n => {
    if (!visSet.has(n.id) || dim(n.id)) return;
    const s = scr.get(n.id);
    if (!s || s.x < -40 || s.y < -40 || s.x > w + 40 || s.y > h + 40) return;
    const isFocus = n.id === state.focusId || n.id === hoverId;
    const isNear = (neigh && neigh.has(n.id)) || (searching && matchedIds.has(n.id));
    const deg = DEG[n.id] || 0;
    const pri = isFocus ? 3 : (isNear ? 2 : (deg >= L.priorityDeg ? 1 : 0));
    items.push({ n, s, pri, deg, dc: Math.hypot(s.x - cx, s.y - cy) });
  });
  items.sort((a, b) => b.pri - a.pri || b.deg - a.deg || a.dc - b.dc);

  /* 3) 逐个找空位（预算按当前可见项数算，缩放 >0.8 时全显） */
  const budget = labelBudget(scale, items.length);
  let extra = 0;
  const boxes = window.__labelDebug ? [] : null;
  for (const it of items) {
    const { n, s, pri } = it;
    const mustShow = pri >= 2;
    if (!mustShow && extra >= budget) continue;
    const text = n.e.name;
    const bw = labelWidth(text) + LABEL_PAD * 2, bh = BH;
    const cands = labelCandidates(s.x, s.y, s.r, bw, bh);
    let box = null, loose = null;
    for (const c of cands) {
      if (c.x < 2 || c.y < 2 || c.x + bw > w - 2 || c.y + bh > h - 2) continue;
      if (!blockFree(labGrid, c.x - LABEL_GAP, c.y - LABEL_GAP, c.x + bw + LABEL_GAP, c.y + bh + LABEL_GAP)) continue;
      if (blockFree(nodeGrid, c.x, c.y, c.x + bw, c.y + bh)) { box = c; break; }
      if (!loose) loose = c;
    }
    if (!box && loose && (mustShow || pri >= 1)) box = loose;
    if (!box) {
      if (!mustShow) continue;
      const c = cands[0];
      if (c.x < 2 || c.y < 2 || c.x + bw > w - 2 || c.y + bh > h - 2) continue;
      if (!blockFree(labGrid, c.x - LABEL_GAP, c.y - LABEL_GAP, c.x + bw + LABEL_GAP, c.y + bh + LABEL_GAP)) continue;
      box = c;
    }
    fillCells(labGrid, box.x, box.y, box.x + bw, box.y + bh);
    if (!mustShow) extra++;
    if (boxes) boxes.push({ t: text, x: box.x, y: box.y, w: bw, h: bh });

    /* 标签离节点较远时补一条细引线，远视角下也认得出归属 */
    const px = clamp(s.x, box.x, box.x + bw), py = clamp(s.y, box.y, box.y + bh);
    const dd = Math.hypot(px - s.x, py - s.y) || 1;
    if (dd - s.r > 7) {
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = "#8c7b5e";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(s.x + (px - s.x) / dd * (s.r + 1), s.y + (py - s.y) / dd * (s.r + 1));
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    const faded = secondary(n.id);
    ctx.globalAlpha = faded ? 0.7 : 1;
    const isFocusLbl = n.id === state.focusId || n.id === hoverId;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(box.x, box.y, bw, bh, L.radius);
    else ctx.rect(box.x, box.y, bw, bh);
    ctx.fillStyle = L.bg;
    ctx.fill();
    ctx.strokeStyle = isFocusLbl ? L.focusBorder : VIZ.hexA(COLOR_OF[n.id] || "#8A7A5E", L.borderAlpha);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = isFocusLbl ? "#f7edd6" : (pri >= 2 ? "#f2e6cf" : "#e9ddc7");
    ctx.fillText(text, box.x + bw / 2, box.y + bh / 2 + 0.5);
  }
  ctx.globalAlpha = 1;
  ctx.textBaseline = "alphabetic";
  if (boxes) window.__labelDebug = { scale, budget, drawn: extra, total: boxes.length, boxes };
}

function drawGraph() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  updateRadii();
  const focusId = state.focusId || hoverId;
  easeDim(focusId ? 1 : 0);
  const proj = VIZ.isProjector();

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.setTransform(DPR * cam.scale, 0, 0, DPR * cam.scale, DPR * cam.ox, DPR * cam.oy);

  const s = cam.scale;
  const neigh = focusId ? new Set([focusId, ...ADJ[focusId].map(a => a.other)]) : null;
  const searching = searchText.length > 0;
  const dim = id => neigh && !neigh.has(id);
  const secondary = id => searching && !matchedIds.has(id);
  const dimK = dimNow;

  /* ── 时代底纹：把「时代维度」画出来 ─────────────────────
     每个时代是一列低透明度色柱，左边界一条虚线；节点横向钉在年份上，
     于是「一列 = 一个时代」这件事不用图例也能看出来。 */
  const band0 = bandX(VIZ.CLOCK.bands[0].name);
  const bandN = bandX(VIZ.CLOCK.bands[VIZ.CLOCK.bands.length - 1].name);
  const gTop = -900, gBot = RAIL_Y + 200;
  /* 底纹只在「有时代/年份约束」时画：自由布局里节点不再落在年份上，
     留着色柱会给出错误暗示，所以随权重一起淡出。 */
  const eraVis = Math.min(1, clockW + colW);
  if (eraVis > 0.12) {
    VIZ.CLOCK.bands.forEach(b => {
      const r = bandX(b.name);
      ctx.fillStyle = VIZ.hexA(b.color, 0.045 * eraVis);
      ctx.fillRect(r.x0, gTop, r.x1 - r.x0, gBot - gTop);
      ctx.strokeStyle = VIZ.hexA(b.color, 0.16 * eraVis);
      ctx.lineWidth = 1 / s;
      ctx.setLineDash([4 / s, 6 / s]);
      ctx.beginPath(); ctx.moveTo(r.x0, gTop); ctx.lineTo(r.x0, gBot); ctx.stroke();
    });
    ctx.setLineDash([]);
    /* 无纪年轨道：一条虚线把它和时间带分开 */
    ctx.strokeStyle = "rgba(162,149,124," + (0.18 * eraVis) + ")";
    ctx.lineWidth = 1 / s;
    ctx.setLineDash([2 / s, 5 / s]);
    ctx.beginPath(); ctx.moveTo(band0.x0, RAIL_Y - 78); ctx.lineTo(bandN.x1, RAIL_Y - 78); ctx.stroke();
    ctx.setLineDash([]);
  }

  /* ── 边：四族语法 ─────────────────────────────────────
     因果 2px 实线 + 箭头；参与细实线；地点虚线；关联点线。
     非关联边带一点弧度（令牌 curve），平行边不会叠成一条，箭头沿切线摆。 */
  const edgeK = proj ? VIZ.PROJECTOR.edge : 1;
  const lod = s < 0.42;
  RELATIONS.forEach((rel, idx) => {
    if (!visSet.has(rel.s) || !visSet.has(rel.t)) return;
    const a = GN[rel.s], b = GN[rel.t];
    const hot = focusId && (rel.s === focusId || rel.t === focusId);
    /* 远景 LOD：130 条 related 在半屏以下隐去，先把骨架留出来 */
    if (lod && !hot && rel.kind === "related") return;
    const inFocus = neigh ? (neigh.has(rel.s) && neigh.has(rel.t)) : false;
    const st = VIZ.edgeStyle(rel);
    let ea;
    if (neigh) ea = hot ? 0.95 : (inFocus ? 0.6 : 0.06 + (0.6 - 0.06) * (1 - dimK) * 0.02);
    else ea = st.alpha;
    if (searching && !matchedIds.has(rel.s) && !matchedIds.has(rel.t)) ea *= 0.45;
    ctx.globalAlpha = clamp(ea, 0, 1);
    ctx.strokeStyle = hot ? VIZ.palette.accent : st.color;
    ctx.fillStyle = hot ? VIZ.palette.accent : st.color;
    ctx.lineWidth = (hot ? 2 : st.width) * edgeK / s;
    ctx.setLineDash(st.dash ? [st.dash[0] / s, st.dash[1] / s] : []);

    let cx = 0, cy = 0, curved = false;
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    if (st.curve) {
      const sign = ((rel.s.charCodeAt(rel.s.length - 1) + idx) % 2) ? 1 : -1;
      const off = Math.min(30, len * st.curve) * sign;
      cx = (a.x + b.x) / 2 + (-dy / len) * off;
      cy = (a.y + b.y) / 2 + (dx / len) * off;
      curved = true;
    }
    ctx.beginPath(); ctx.moveTo(a.x, a.y);
    if (curved) ctx.quadraticCurveTo(cx, cy, b.x, b.y); else ctx.lineTo(b.x, b.y);
    ctx.stroke();

    /* 箭头：方向取末段切线（曲线用控制点→终点，直线用起点→终点） */
    const tx = curved ? b.x - cx : dx, ty = curved ? b.y - cy : dy;
    const tl = Math.hypot(tx, ty) || 1;
    if (st.arrow || hot) drawArrow(b.x, b.y, tx / tl, ty / tl, b.r);

    if (hot) {
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = "#D8C7A4";
      ctx.font = (10 / Math.max(s, 0.7)) + "px sans-serif";
      ctx.textAlign = "center";
      const mx = curved ? (a.x + 2 * cx + b.x) / 4 : (a.x + b.x) / 2;
      const my = curved ? (a.y + 2 * cy + b.y) / 4 : (a.y + b.y) / 2;
      ctx.fillText(rel.r, mx, my - 4 / Math.max(s, 0.7));
    }
  });
  ctx.setLineDash([]);

  /* ── 节点：形状=类型、颜色=时代、尺寸恒定、枢纽双层光晕 ── */
  const nodeK = proj ? VIZ.PROJECTOR.node : 1;
  gnodes.forEach(n => {
    if (!visSet.has(n.id)) return;
    const c = COLOR_OF[n.id] || "#8A7A5E";
    const near = neigh ? neigh.has(n.id) : true;
    const a = neigh ? (near ? 1 : 0.15 - 0.07 * dimK) : (secondary(n.id) ? 0.55 : 1);
    const deg = DEG[n.id] || 0;
    ctx.globalAlpha = a;
    const halo = VIZ.haloOf(deg);
    for (let i = 0; i < halo.length; i++) {
      ctx.globalAlpha = a * halo[i][1];
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(n.x, n.y, n.r * halo[i][0], 0, 7); ctx.fill();
    }
    ctx.globalAlpha = a;
    if (n.id === focusId || (searching && matchedIds.has(n.id))) {
      ctx.beginPath(); ctx.arc(n.x, n.y, n.r + 5 / s, 0, 7);
      ctx.strokeStyle = VIZ.palette.accent; ctx.lineWidth = 1.5 / s;
      ctx.globalAlpha = a * 0.85; ctx.stroke();
      ctx.globalAlpha = a;
    } else if (near && neigh) {
      ctx.beginPath(); ctx.arc(n.x, n.y, n.r + 1.5 / s, 0, 7);
      ctx.strokeStyle = c; ctx.lineWidth = 1 / s;
      ctx.globalAlpha = a * 0.8; ctx.stroke();
      ctx.globalAlpha = a;
    }
    if (nodeK === 1) nodePath(n);
    else { const keep = n.r; n.r = keep * nodeK; nodePath(n); n.r = keep; }
    ctx.fillStyle = c; ctx.fill();
    ctx.strokeStyle = VIZ.palette.bg; ctx.lineWidth = 1.5 / s; ctx.stroke();
    /* 枢纽挖一个背景色内芯：远看是环，近看仍是一个点，密度高时可辨 */
    if (deg >= VIZ.NODE.hubMinDeg) {
      ctx.globalAlpha = a * 0.9;
      ctx.fillStyle = VIZ.palette.bg;
      ctx.beginPath(); ctx.arc(n.x, n.y, n.r * 0.4, 0, 7); ctx.fill();
      ctx.globalAlpha = a;
    }
  });

  /* 点击扩散环：200ms 内从 r 扩到 3.2r，边扩边淡 */
  if (ripple && GN[ripple.id]) {
    const n = GN[ripple.id];
    const k = clamp((performance.now() - ripple.t0) / VIZ.MOTION.click, 0, 1);
    ctx.globalAlpha = (1 - k) * 0.55;
    ctx.strokeStyle = VIZ.palette.accent;
    ctx.lineWidth = 2 / s;
    ctx.beginPath(); ctx.arc(n.x, n.y, n.r * (1 + 2.2 * k), 0, 7); ctx.stroke();
  }
  ctx.globalAlpha = 1;

  /* 标签：回到屏幕坐标系绘制，避免字号随缩放变化 */
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  /* 无纪年轨道的小注：屏幕坐标，10px 恒定；给一层底色，压住下面的节点 */
  const railSx = band0.x0 * s + cam.ox, railSy = (RAIL_Y - 88) * s + cam.oy;
  if (eraVis > 0.2 && railSy > -20 && railSy < h - AXIS_H - 4) {
    const label = "无纪年 · 地点 / 典籍";
    ctx.font = "10px " + LABEL_FAMILY;
    const lw = ctx.measureText(label).width;
    const lx = Math.max(6, railSx + 4);
    ctx.fillStyle = "rgba(11,10,8,.72)";
    ctx.fillRect(lx - 4, railSy - 8, lw + 8, 16);
    ctx.fillStyle = "rgba(162,149,124,.62)";
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.fillText(label, lx, railSy);
  }

  /* 时代表头：与底部时间轴一上一下呼应，横向平移时跟着走 */
  if (clockW > 0.5) {
    ctx.font = "600 11px " + LABEL_FAMILY;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    VIZ.CLOCK.bands.forEach(b => {
      const r = bandX(b.name);
      const cxs = (r.x0 + r.x1) / 2 * s + cam.ox;
      const wpx = (r.x1 - r.x0) * s;
      if (cxs < -40 || cxs > w + 40 || wpx < 26) return;
      ctx.fillStyle = VIZ.hexA(b.color, 0.85);
      ctx.fillText(b.name, cxs, 18);
      const half = Math.min(28, wpx / 2 - 4);
      ctx.strokeStyle = VIZ.hexA(b.color, 0.22);
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cxs - half, 24); ctx.lineTo(cxs + half, 24); ctx.stroke();
    });
    ctx.textBaseline = "middle";
  }

  drawLabels(w, h, { neigh, secondary, dim });
  drawAxis(w, h);
  ctx.globalAlpha = 1;
}

/* ═══════════ 底部时间轴（屏幕空间） ═══════════
   三层信息：密度条（当前可见节点按年份落桶）→ 时代带（点击筛选）→ 年份刻度。
   这一层不参与 cam 变换，缩放平移时轴保持不动。 */
let axisHover = null, axisDown = null;

function axisTop() { return canvas.clientHeight - AXIS_H; }
function axisHitBand(px, py) {
  const y0 = axisTop();
  if (py < y0 + VIZ.AXIS.bandY - 5 || py > y0 + VIZ.AXIS.bandY + VIZ.AXIS.bandH + 7) return null;
  const wx = (px - cam.ox) / (cam.scale || 1);
  /* 时代列模式下横轴是等距的列，取最近一列；年代带模式按年份反查 */
  if (colW > 0.5) {
    let best = null, bd = 1e9;
    VIZ.CLOCK.bands.forEach(b => {
      const r = bandX(b.name);
      const d = Math.abs(wx - (r.x0 + r.x1) / 2);
      if (d < bd) { bd = d; best = b.name; }
    });
    return best;
  }
  const info = VIZ.xToYear(wx);
  return info ? info.era : null;
}
function fmtAxisYear(y) {
  if (!Number.isFinite(y)) return "";
  if (y === 0) return "0";
  return y < 0 ? "前" + (-y) : String(y);
}

function drawAxis(w, h) {
  const A = VIZ.AXIS, s = cam.scale || 1;
  const y0 = h - A.h;
  /* 自由布局里横轴不再对应用份：整套刻度淡下去，只留「点一下切时代」的功能 */
  const axFade = 0.35 + 0.65 * Math.min(1, clockW + colW);
  const yearsOn = clockW > 0.5;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = A.bg;
  ctx.fillRect(0, y0, w, A.h);
  ctx.strokeStyle = A.line;
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, y0 + .5); ctx.lineTo(w, y0 + .5); ctx.stroke();

  /* 密度：只统计当前可见集合，筛时代/类型时密度条跟着变。
     时代列模式下横轴不再对应年份，密度条会让位，避免给出错误暗示。 */
  if (clockW > 0.5) {
    const bins = clamp(Math.round(w / 9), 40, 240);
    const binW = w / bins;
    const counts = new Float32Array(bins);
    visSet.forEach(id => {
      const e = BY_ID[id];
      if (!e) return;
      const y = nodeYear(e);
      if (y == null) return;
      const sx = VIZ.yearToX(y) * s + cam.ox;
      if (sx < 0 || sx >= w) return;
      counts[clamp(Math.floor(sx / binW), 0, bins - 1)]++;
    });
    let mx = 1;
    for (let i = 0; i < bins; i++) if (counts[i] > mx) mx = counts[i];
    for (let i = 0; i < bins; i++) {
      if (!counts[i]) continue;
      const bh = Math.max(1.5, counts[i] / mx * A.densityH);
      const info = VIZ.xToYear(((i + .5) * binW - cam.ox) / s);
      ctx.fillStyle = VIZ.hexA(info ? VIZ.colorOfEra(info.era) : "#8A7A5E", 0.5);
      ctx.fillRect(i * binW, y0 + A.densityY + A.densityH - bh, Math.max(1, binW - 1), bh);
    }
  }

  /* 时代带 */
  ctx.textBaseline = "middle";
  let lastLabelX = -999;
  VIZ.CLOCK.bands.forEach(b => {
    const r = bandX(b.name);
    const sx0 = r.x0 * s + cam.ox, sx1 = r.x1 * s + cam.ox;
    if (sx1 < -4 || sx0 > w + 4) return;
    const x0 = Math.max(0, sx0), x1 = Math.min(w, sx1);
    const on = filterEra === b.name;
    ctx.fillStyle = VIZ.hexA(b.color, (on ? .34 : .15) * axFade);
    ctx.fillRect(x0, y0 + A.bandY, x1 - x0, A.bandH);
    if (x1 - x0 > 34) {
      ctx.fillStyle = on ? "#FBF3E2" : VIZ.hexA(b.color, .95 * axFade);
      ctx.font = "600 " + A.font + "px " + LABEL_FAMILY;
      ctx.textAlign = "left";
      ctx.fillText(b.name, x0 + 6, y0 + A.bandY + A.bandH / 2 + .5);
    }
    /* 年份太挤就跳过，别把「18411912」糊成一串；自由布局里不画年份 */
    if (yearsOn && sx0 > 0 && sx0 < w - 2 && sx0 - lastLabelX > 34) {
      ctx.fillStyle = "rgba(162,149,124,.72)";
      ctx.font = A.font + "px " + LABEL_FAMILY;
      ctx.textAlign = "left";
      ctx.fillText(fmtAxisYear(b.from), sx0 + 2, y0 + A.labelY);
      lastLabelX = sx0;
    }
  });
  const lastBand = VIZ.CLOCK.bands[VIZ.CLOCK.bands.length - 1];
  const lastX = bandX(lastBand.name).x1 * s + cam.ox;
  if (yearsOn && lastX > 10 && lastX < w && lastX - lastLabelX > 34) {
    ctx.fillStyle = "rgba(162,149,124,.72)";
    ctx.font = A.font + "px " + LABEL_FAMILY;
    ctx.textAlign = "right";
    ctx.fillText(fmtAxisYear(lastBand.to), lastX - 2, y0 + A.labelY);
  }

  /* 悬停：竖线 + 年份/时代提示 */
  if (axisHover != null) {
    const info = VIZ.xToYear((axisHover - cam.ox) / s);
    ctx.strokeStyle = "rgba(233,196,106,.45)";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(axisHover + .5, y0); ctx.lineTo(axisHover + .5, h); ctx.stroke();
    if (info) {
      const t = fmtAxisYear(info.year) + (info.era ? " · " + info.era : "");
      ctx.font = "11px " + LABEL_FAMILY;
      const tw = ctx.measureText(t).width;
      const tx = clamp(axisHover - tw / 2, 4, Math.max(4, w - tw - 4));
      ctx.fillStyle = "rgba(20,16,11,.96)";
      ctx.fillRect(tx - 5, y0 - 21, tw + 10, 16);
      ctx.fillStyle = VIZ.palette.ink;
      ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillText(t, tx, y0 - 13);
    }
  }
  ctx.textBaseline = "alphabetic";
}

function graphLoop() {
  if (alpha > 0.015 && !document.hidden) {
    tick(); alpha *= 0.985; drawGraph();
    graphRAF = requestAnimationFrame(graphLoop);
  } else {
    graphRAF = null;
    drawGraph();
  }
}
function kickGraph() {
  if (REDUCED) { alpha = 0; drawGraph(); return; }
  if (graphRAF == null && !document.hidden) graphRAF = requestAnimationFrame(graphLoop);
}

/* 交互：平移 / 缩放 / 拖节点 / 点击 / 双指 */
function toWorld(px, py) { return { x: (px - cam.ox) / cam.scale, y: (py - cam.oy) / cam.scale }; }
function hitNode(px, py) {
  const p = toWorld(px, py);
  const s = cam.scale || 1;
  let best = null, bd = 1e9;
  gnodes.forEach(n => {
    if (!visSet.has(n.id)) return;
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    /* 热区按屏幕像素算，且不小于 12px 直径：缩到 0.2 倍也能点中 */
    const hot = Math.max(VIZ.radiusOf(DEG[n.id]), VIZ.NODE.minHitRadius) / s;
    if (d < hot && d < bd) { best = n; bd = d; }
  });
  return best;
}
function zoomAt(px, py, k) {
  const ns = clamp(cam.scale * k, 0.12, 4);
  cam.ox = px - (px - cam.ox) * (ns / cam.scale);
  cam.oy = py - (py - cam.oy) * (ns / cam.scale);
  cam.scale = ns;
  drawGraph();
}
canvas.addEventListener("mousedown", e => {
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left, py = e.clientY - rect.top;
  moved = false;
  /* 时间轴优先：点在轴上不拖图，抬手时当作「切时代」 */
  if (py >= axisTop()) { axisDown = { px, py }; lastPt = { x: px, y: py }; return; }
  const n = hitNode(px, py);
  if (n) { dragNode = n; alpha = Math.max(alpha, 0.25); kickGraph(); }
  else { panning = true; canvas.classList.add("dragging"); }
  lastPt = { x: px, y: py };
});
window.addEventListener("mousemove", e => {
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left, py = e.clientY - rect.top;
  if (state.view === "graph" && !dragNode && !panning && py >= axisTop()) {
    hoverId = null;
    canvas.style.cursor = "pointer";
    if (axisHover !== px) { axisHover = px; drawGraph(); }
    return;
  }
  if (axisHover != null) { axisHover = null; canvas.style.cursor = "grab"; drawGraph(); }
  if (dragNode) {
    const p = toWorld(px, py);
    dragNode.x = p.x; dragNode.y = p.y;
    alpha = Math.max(alpha, 0.2); moved = true; kickGraph();
  } else if (panning && lastPt) {
    cam.ox += px - lastPt.x; cam.oy += py - lastPt.y;
    lastPt = { x: px, y: py }; moved = true; drawGraph();
  } else if (px >= 0 && py >= 0 && px <= rect.width && py <= rect.height && state.view === "graph") {
    const n = hitNode(px, py);
    const id = n ? n.id : null;
    if (id !== hoverId) { hoverId = id; canvas.style.cursor = n ? "pointer" : "grab"; drawGraph(); }
  }
});
window.addEventListener("mouseup", () => {
  if (axisDown) {
    const band = axisHitBand(axisDown.px, axisDown.py);
    axisDown = null;
    if (band) {
      filterEra = filterEra === band ? "all" : band;
      syncLegend();
      applyFilter();
    }
    return;
  }
  if (dragNode && !moved) {
    startRipple(dragNode.id);
    select(dragNode.id, { source: "graph", depth: 0 });
    drawGraph(); openDetail(dragNode.id);
  } else if (panning && !moved) {
    clearSelect();
  }
  dragNode = null; panning = false; canvas.classList.remove("dragging");
});
canvas.addEventListener("wheel", e => {
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  zoomAt(e.clientX - rect.left, e.clientY - rect.top, e.deltaY < 0 ? 1.12 : 0.89);
}, { passive: false });

let pinchDist = null;
canvas.addEventListener("touchstart", e => {
  if (e.touches.length === 2) {
    pinchDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    dragNode = null; panning = false;
    return;
  }
  if (e.touches.length !== 1) return;
  const t = e.touches[0], rect = canvas.getBoundingClientRect();
  const px = t.clientX - rect.left, py = t.clientY - rect.top;
  if (py >= axisTop()) { axisDown = { px, py }; lastPt = { x: px, y: py }; return; }
  const n = hitNode(px, py);
  moved = false;
  if (n) dragNode = n; else panning = true;
  lastPt = { x: px, y: py };
}, { passive: true });
canvas.addEventListener("touchmove", e => {
  if (e.touches.length === 2 && pinchDist) {
    const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    const rect = canvas.getBoundingClientRect();
    const mx = (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect.left;
    const my = (e.touches[0].clientY + e.touches[1].clientY) / 2 - rect.top;
    zoomAt(mx, my, d / pinchDist);
    pinchDist = d;
    e.preventDefault();
    return;
  }
  if (e.touches.length !== 1 || !lastPt) return;
  const t = e.touches[0], rect = canvas.getBoundingClientRect();
  const px = t.clientX - rect.left, py = t.clientY - rect.top;
  if (dragNode) { const p = toWorld(px, py); dragNode.x = p.x; dragNode.y = p.y; alpha = Math.max(alpha, 0.2); kickGraph(); }
  else if (panning) { cam.ox += px - lastPt.x; cam.oy += py - lastPt.y; }
  lastPt = { x: px, y: py }; moved = true; drawGraph();
  e.preventDefault();
}, { passive: false });
canvas.addEventListener("touchend", () => {
  pinchDist = null;
  if (axisDown) {
    const band = axisHitBand(axisDown.px, axisDown.py);
    axisDown = null;
    if (band) {
      filterEra = filterEra === band ? "all" : band;
      syncLegend();
      applyFilter();
    }
    return;
  }
  if (dragNode && !moved) {
    select(dragNode.id, { source: "graph", depth: 0 });
    drawGraph(); openDetail(dragNode.id);
  }
  dragNode = null; panning = false;
});

/* 键盘操作 canvas：方向键在节点间移动，Enter 打开详情，Esc 清除，+/− 缩放 */
canvas.addEventListener("keydown", e => {
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
    const list = gnodes.filter(n => visSet.has(n.id)).sort((a, b) => a.x - b.x || a.y - b.y);
    if (!list.length) return;
    let i = list.findIndex(n => n.id === state.focusId);
    const d = (e.key === "ArrowRight" || e.key === "ArrowDown") ? 1 : -1;
    i = i < 0 ? (d > 0 ? 0 : list.length - 1) : (i + d + list.length) % list.length;
    select(list[i].id, { source: "keyboard", depth: 0, moveTime: false });
    centerOn(list[i].id);
    e.preventDefault();
    return;
  }
  if (e.key === "+" || e.key === "=") { zoomAt(canvas.clientWidth / 2, canvas.clientHeight / 2, 1.15); e.preventDefault(); }
  else if (e.key === "-") { zoomAt(canvas.clientWidth / 2, canvas.clientHeight / 2, 0.87); e.preventDefault(); }
  else if (e.key === "Enter" && state.focusId) { openDetail(state.focusId); e.preventDefault(); }
  else if (e.key === "Escape") { clearSelect(); }
});

/* 搜索 + 结果列表（键盘可达） */
let resultItems = [], resultActive = -1;
function renderResults() {
  const box = $("graph-results");
  const input = $("graph-search");
  if (!searchText) {
    box.classList.add("hidden");
    input.setAttribute("aria-expanded", "false");
    resultItems = []; resultActive = -1;
    return;
  }
  const list = ENTITIES.filter(e => matchedIds.has(e.id)).slice(0, 12);
  resultItems = list;
  resultActive = list.length ? 0 : -1;
  box.innerHTML = list.length ? list.map((e, i) => `
    <div class="gr-item ${i === 0 ? "active" : ""}" role="option" id="gr-${i}" aria-selected="${i === 0}" data-id="${e.id}" tabindex="-1">
      <span class="gr-name">${esc(e.name)}</span>
      <span class="gr-type ${e.type}">${TYPE_NAME[e.type]}</span>
      <span class="gr-years">${esc(e.type === "place" ? "" : (e.type === "person" ? fmtShort(e.birth) + "–" + fmtShort(e.death) : (e.type === "work" ? (e.dynasty || "") : fmtShort(e.year))))}</span>
    </div>`).join("") : '<div class="gr-item">无匹配实体</div>';
  box.classList.remove("hidden");
  input.setAttribute("aria-expanded", "true");
  box.querySelectorAll(".gr-item[data-id]").forEach(el =>
    el.addEventListener("click", () => focusNode(el.dataset.id)));
}
function moveResultActive(d) {
  if (!resultItems.length) return;
  resultActive = (resultActive + d + resultItems.length) % resultItems.length;
  const box = $("graph-results");
  box.querySelectorAll(".gr-item").forEach((el, i) => {
    el.classList.toggle("active", i === resultActive);
    el.setAttribute("aria-selected", String(i === resultActive));
  });
  const act = box.children[resultActive];
  if (act) act.scrollIntoView({ block: "nearest" });
  $("graph-search").setAttribute("aria-activedescendant", "gr-" + resultActive);
}
$("graph-search").addEventListener("input", e => {
  searchText = e.target.value.trim();
  computeMatched();
  applyFilter();
  renderResults();
});
$("graph-search").addEventListener("keydown", e => {
  if (e.key === "ArrowDown") { moveResultActive(1); e.preventDefault(); }
  else if (e.key === "ArrowUp") { moveResultActive(-1); e.preventDefault(); }
  else if (e.key === "Enter") {
    if (resultItems[resultActive]) { focusNode(resultItems[resultActive].id); e.preventDefault(); }
  } else if (e.key === "Escape") {
    searchText = ""; $("graph-search").value = "";
    computeMatched(); applyFilter(); renderResults();
  }
});
$("type-chips").addEventListener("click", e => {
  const b = e.target.closest(".chip");
  if (!b) return;
  filterType = b.dataset.type;
  document.querySelectorAll("#type-chips .chip").forEach(c => {
    c.classList.toggle("active", c === b);
    c.setAttribute("aria-pressed", String(c === b));
  });
  applyFilter();
});
$("focus-depth").addEventListener("change", e => {
  focusDepth = +e.target.value;
  if (focusDepth > 0 && !state.focusId && state.focusId) state.focusId = state.focusId;
  applyFilter();
});
function applyFilter() {
  visSet = visibleNodes();
  $("graph-empty").classList.toggle("hidden", visSet.size > 0);
  if (state.focusId && !visSet.has(state.focusId)) state.focusId = null;
  alpha = 0.4;
  fitView(); kickGraph();
  syncLegend(); announceGraph();
}

/* ── 图例与布局控件 ───────────────────────────────────────
   图例第二行「颜色=时代」本身就是筛选器：点一个时代只留该段，
   再点一次取消。aria-pressed 与视觉态必须同步，否则读屏用户读不到当前筛选。 */
$("era-legend").addEventListener("click", e => {
  const b = e.target.closest(".era-item");
  if (!b) return;
  filterEra = (filterEra === b.dataset.era) ? "all" : b.dataset.era;
  applyFilter();
});
$("layout-mode").addEventListener("change", e => {
  setLayout(e.target.value);
  announceGraph();
});
function syncLegend() {
  const box = $("era-legend");
  if (!box) return;
  box.querySelectorAll(".era-item").forEach(b => {
    const on = b.dataset.era === filterEra;
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", String(on));
    /* 色块由令牌上色：HTML 里不写死颜色，改令牌就整体换肤 */
    const sw = b.querySelector(".era-sw");
    if (sw) sw.style.background = VIZ.colorOfEra(b.dataset.era);
  });
  const sel = $("layout-mode");
  if (sel && sel.value !== layoutMode) sel.value = layoutMode;
  /* 关系图例的线色同样取自令牌，避免 HTML 里写死一份颜色 */
  const eg = $("edge-legend");
  if (eg) eg.querySelectorAll(".ln").forEach(el => {
    const st = VIZ.EDGE[el.dataset.family];
    if (st) el.style.setProperty("--c", st.color);
  });
}
const LAYOUT_NAME = { band: "年代带", era: "时代列", force: "自由" };
function announceGraph() {
  const live = $("graph-live");
  if (!live) return;
  const cnt = {};
  visSet.forEach(id => { const k = ERA_OF[id] || "中性"; cnt[k] = (cnt[k] || 0) + 1; });
  const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
  let hub = null, hd = -1;
  visSet.forEach(id => { const d = DEG[id] || 0; if (d > hd) { hd = d; hub = id; } });
  live.textContent = `当前显示 ${visSet.size} 个节点` +
    (top ? `，最多的是${top[0]}（${top[1]} 个）` : "") +
    (hub && BY_ID[hub] ? `，连接最多的是${BY_ID[hub].name}（${hd} 条）` : "") +
    (filterEra !== "all" ? `，已按${filterEra}筛选` : "") +
    `，布局：${LAYOUT_NAME[layoutMode] || layoutMode}`;
}
$("graph-zoom-in").addEventListener("click", () => zoomAt(canvas.clientWidth / 2, canvas.clientHeight / 2, 1.2));
$("graph-zoom-out").addEventListener("click", () => zoomAt(canvas.clientWidth / 2, canvas.clientHeight / 2, 0.83));
$("graph-fit").addEventListener("click", () => { fitView(); drawGraph(); });
$("graph-reset").addEventListener("click", () => {
  searchText = ""; $("graph-search").value = "";
  filterType = "all"; focusDepth = 0; $("focus-depth").value = "0";
  filterEra = "all"; setLayout("band");
  document.querySelectorAll("#type-chips .chip").forEach(c => {
    c.classList.toggle("active", c.dataset.type === "all");
    c.setAttribute("aria-pressed", String(c.dataset.type === "all"));
  });
  computeMatched(); renderResults(); applyFilter();
  clearSelect();
});

function centerOn(id) {
  const n = GN[id];
  if (!n) return;
  cam.scale = 1.4;
  const drawerW = drawer.classList.contains("open") ? Math.min(380, window.innerWidth * 0.92) : 0;
  cam.ox = (canvas.clientWidth - drawerW) / 2 - n.x * cam.scale;
  cam.oy = (canvas.clientHeight - AXIS_H) / 2 - n.y * cam.scale;
  drawGraph();
}
function focusNode(id) {
  switchView("graph", true);
  searchText = ""; $("graph-search").value = "";
  filterType = "all"; focusDepth = 0; $("focus-depth").value = "0";
  filterEra = "all";
  document.querySelectorAll("#type-chips .chip").forEach(c => {
    c.classList.toggle("active", c.dataset.type === "all");
    c.setAttribute("aria-pressed", String(c.dataset.type === "all"));
  });
  computeMatched(); renderResults();
  syncLegend();
  visSet = visibleNodes();
  $("graph-empty").classList.add("hidden");
  select(id, { source: "focus", push: true });
  centerOn(id);
}

/* ═══════════ 视图二：时空漫游 ═══════════ */
const T_MIN = -2070, T_MAX = 2026;
const tStart = $("t-start"), tEnd = $("t-end");
const mapSvg = $("map-svg");
const SVGNS = "http://www.w3.org/2000/svg";

function projX(lng) { return 40 + (lng - 60) / (142 - 60) * 920; }
function projY(lat) { return 30 + (55 - lat) / (55 - 17) * 560; }

/* 简化中国轮廓（示意） */
const OUTLINE = [
  [73.5, 39.5], [74.8, 37.0], [78.0, 35.5], [78.9, 34.3], [81.0, 30.4], [85.0, 28.3],
  [88.8, 27.9], [92.0, 27.7], [94.6, 29.3], [97.5, 28.2], [98.7, 26.0], [97.8, 24.0],
  [99.0, 22.1], [101.8, 21.1], [102.1, 22.4], [105.3, 23.3], [108.1, 21.5], [110.2, 21.2],
  [113.6, 22.2], [116.7, 23.3], [119.6, 25.9], [121.9, 29.5], [121.8, 31.9], [120.3, 34.3],
  [122.5, 37.4], [119.2, 37.2], [117.8, 39.0], [121.5, 40.9], [124.3, 39.8], [126.9, 41.8],
  [128.1, 42.0], [130.6, 42.3], [131.3, 45.0], [134.5, 48.3], [131.0, 47.7], [127.5, 50.2],
  [126.0, 52.8], [121.5, 53.3], [119.9, 50.2], [117.8, 49.5], [115.6, 47.9], [111.9, 45.1],
  [105.0, 41.6], [101.0, 42.5], [96.4, 42.9], [90.9, 45.2], [85.6, 47.0], [83.0, 47.2],
  [82.3, 45.5], [79.9, 44.9], [76.5, 40.4]
];

function svgEl(tag, attrs, parent) {
  const el = document.createElementNS(SVGNS, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(el);
  return el;
}

let dynMarkers = null;
const markerEls = new Map();
function bindRoamSvgMarker(g, e) {
  const kind = e.type === "person" ? "人物" : e.type === "event" ? "事件" : "地点/都城";
  g.setAttribute("role", "button");
  g.setAttribute("tabindex", "0");
  g.setAttribute("aria-label", kind + "：" + e.name);
  g.dataset.roamMarker = "1";
  const activate = ev => {
    if (ev.type === "keydown" && ev.key !== "Enter" && ev.key !== " " && ev.key !== "Spacebar") return;
    if (ev.type === "keydown") ev.preventDefault();
    select(e.id, { source: "roam", depth: 1 });
    openDetail(e.id);
  };
  g.addEventListener("click", activate);
  g.addEventListener("keydown", activate);
}
function buildMapBase() {
  mapSvg.innerHTML = "";
  for (let lng = 60; lng <= 140; lng += 10) {
    svgEl("line", { x1: projX(lng), y1: 30, x2: projX(lng), y2: 590, stroke: "#2a2318", "stroke-width": 1 }, mapSvg);
    const t = svgEl("text", { x: projX(lng), y: 608, fill: "#5c5140", "font-size": 10, "text-anchor": "middle" }, mapSvg);
    t.textContent = lng + "°E";
  }
  for (let lat = 20; lat <= 50; lat += 10) {
    svgEl("line", { x1: 40, y1: projY(lat), x2: 960, y2: projY(lat), stroke: "#2a2318", "stroke-width": 1 }, mapSvg);
    const t = svgEl("text", { x: 12, y: projY(lat) + 3, fill: "#5c5140", "font-size": 10 }, mapSvg);
    t.textContent = lat + "°N";
  }
  const pts = OUTLINE.map(p => projX(p[0]).toFixed(1) + "," + projY(p[1]).toFixed(1)).join(" ");
  svgEl("polygon", { points: pts, fill: "rgba(212,162,78,0.05)", stroke: "#57431f", "stroke-width": 1.5, "stroke-linejoin": "round" }, mapSvg);
  ENTITIES.filter(e => e.type === "place").forEach(p => {
    const g = svgEl("g", { cursor: "pointer" }, mapSvg);
    const shape = svgEl("rect", {
      x: projX(p.lng) - 3.5, y: projY(p.lat) - 3.5, width: 7, height: 7,
      fill: "#58a18f", transform: `rotate(45 ${projX(p.lng)} ${projY(p.lat)})`, opacity: 0.9
    }, g);
    const t = svgEl("text", { x: projX(p.lng) + 8, y: projY(p.lat) + 4, fill: "#7fb5a6", "font-size": 11 }, g);
    t.textContent = p.name;
    const title = svgEl("title", {}, g); title.textContent = p.name + " · " + p.desc;
    bindRoamSvgMarker(g, p);
    mapSvg.appendChild(g);
    markerEls.set(p.id, { g, kind: "place", shape });
  });
  dynMarkers = svgEl("g", {}, mapSvg);
}

function jitter(id, k) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 997;
  return ((h * (k + 3)) % 13) - 6;
}
function makeMarker(e) {
  const x = projX(e.lng) + jitter(e.id, e.type === "person" ? 1 : 3);
  const y = projY(e.lat) + jitter(e.id, e.type === "person" ? 2 : 4);
  const g = svgEl("g", { cursor: "pointer" }, dynMarkers);
  let shape;
  if (e.type === "person") {
    shape = svgEl("circle", { cx: x, cy: y, r: 4.5, fill: "#d4a24e", opacity: 0.85, stroke: "#16120d", "stroke-width": 1 }, g);
    const title = svgEl("title", {}, g); title.textContent = e.name + "（" + lifeSpan(e) + "）";
  } else {
    shape = svgEl("rect", { x: x - 5, y: y - 5, width: 10, height: 10, fill: "#c65f52", transform: `rotate(45 ${x} ${y})`, stroke: "#16120d", "stroke-width": 1 }, g);
    const t = svgEl("text", { x: x + 9, y: y - 6, fill: "#e0a99f", "font-size": 11 }, g);
    t.textContent = e.name;
    const title = svgEl("title", {}, g); title.textContent = e.name + "（" + entityYears(e) + "）";
  }
  bindRoamSvgMarker(g, e);
  const m = { g, kind: e.type, shape };
  markerEls.set(e.id, m);
  return m;
}

let lastRoamKey = "", lastRoamSig = "";
function renderRoam(force) {
  if (!dynMarkers) return;
  if (state.view !== "roam" && !force) return;
  const s = +tStart.value, e = +tEnd.value;
  const key = Math.floor(s / 5) + "|" + Math.floor(e / 5);
  if (!force && key === lastRoamKey) return;
  lastRoamKey = key;
  state.start = s; state.end = e;

  $("range-label").textContent = fmtYear(s) + " — " + fmtYear(e);
  tStart.setAttribute("aria-valuetext", fmtYear(s));
  tEnd.setAttribute("aria-valuetext", fmtYear(e));
  $("playhead").style.left = pct((s + e) / 2) + "%"; // A：播放头也对齐中点（非播放时即焦点线）
  syncWindowDrag();
  updateFocusCursor();

  const events = ENTITIES.filter(x => x.type === "event" && x.year >= s && x.year <= e);
  const persons = ENTITIES.filter(x => x.type === "person" && (x.birth != null || x.death != null) && (x.birth == null ? -9999 : x.birth) <= e && (x.death == null ? 9999 : x.death) >= s);
  const places = ENTITIES.filter(x => x.type === "place");
  const wanted = new Set([...events, ...persons].map(x => x.id));

  if (window.Roam3D && Roam3D.active) {
    Roam3D.sync(s, e, events, persons, places);
  } else {
    updateTerritory((s + e) / 2, true); // V51-4：焦点年=窗口中点，避免 SVG 回退下 HUD/疆域与窗口错位
    // 复用 SVG 节点：只增建/显隐，不重建（地点常显，不参与显隐）
    wanted.forEach(id => {
      let m = markerEls.get(id);
      if (!m) m = makeMarker(BY_ID[id]);
      m.g.style.display = "";
    });
    markerEls.forEach((m, id) => { if (m.kind !== "place" && !wanted.has(id)) m.g.style.display = "none"; });
  }

  // 侧栏仅在集合变化时重建
  const sig = [...wanted].sort().join(",");
  if (sig !== lastRoamSig) {
    lastRoamSig = sig;
    $("roam-list-title").textContent = `此时空窗口 · ${events.length} 事件 / ${persons.length} 人物`;
    const items = [
      ...events.map(x => ({ x, kind: "event" })),
      ...persons.map(x => ({ x, kind: "person" }))
    ].sort((a, b) => (a.kind === "event" ? a.x.year : (a.x.birth ?? a.x.death ?? 0)) - (b.kind === "event" ? b.x.year : (b.x.birth ?? b.x.death ?? 0)));
    $("roam-events").innerHTML = items.length ? items.map(({ x, kind }) => `
      <div class="roam-item" data-id="${x.id}" role="button" tabindex="0">
        <span class="ri-name">${esc(x.name)}</span>
        <span class="ri-year ${kind}">${kind === "event" ? fmtShort(x.year) : fmtShort(x.birth) + "–" + fmtShort(x.death)}</span>
        <div class="ri-desc">${esc(x.desc)}</div>
      </div>`).join("") : '<div class="roam-none">此时间窗口内暂无收录内容，试试拖动时间轴或跳转朝代。</div>';
    $("roam-events").querySelectorAll(".roam-item").forEach(el => {
      const go = () => { openRoamNarrative(el.dataset.id, "roam-list"); };
      el.addEventListener("click", go);
      el.addEventListener("keydown", ev => {
        if (ev.key !== "Enter" && ev.key !== " " && ev.key !== "Spacebar") return;
        ev.preventDefault();
        go();
      });
    });
  }
  updateLinkCard();
  markRelationUI();
  updateHash();
}

function dynastyOfApp(year) {
  const hit = (typeof DYNASTIES !== "undefined" ? DYNASTIES : []).filter(d => year >= d.start && year <= d.end).sort((a, b) => b.start - a.start)[0];
  if (hit) return hit;
  if (year >= 908 && year <= 959) return { name: "五代十国", start: 907, end: 960 };
  if (year >= 1912) return { name: "近现代（无疆域图层）", start: 1912, end: 2026 };
  if (year < -1046) return { name: "夏商（无疆域图层）", start: -2070, end: -1047 };
  return { name: "过渡期（无独立疆域图层）", start: year, end: year };
}
function updateLinkCard() {
  const card = $("link-card"); if (!card) return;
  const focusKey = state.focusId || "";
  if (card.dataset.panelFocus !== focusKey) {
    card.dataset.panelFocus = focusKey;
    card.scrollTop = 0;
  }
  const s = +tStart.value, e = +tEnd.value;
  const events = ENTITIES.filter(x => x.type === "event" && x.year >= s && x.year <= e);
  const persons = ENTITIES.filter(x => x.type === "person" && (x.birth != null || x.death != null) && (x.birth == null ? -9999 : x.birth) <= e && (x.death == null ? 9999 : x.death) >= s);
  const mid = Math.round((s + e) / 2);
  const d = dynastyOfApp(mid);
  const rc = (typeof window !== "undefined") ? window.__ROAM_CAPS : null; // 3D 首次 sync 前为 undefined；不要过早把有坐标都城误报为“无坐标”
  let capTxt;
  if (!d.capital) capTxt = "—";
  else if (rc && rc.matched.length) capTxt = rc.matched.join("、") + (rc.unmatched.length ? "；无坐标：" + rc.unmatched.join("、") : "");
  else capTxt = rc ? d.capital + "（无坐标）" : d.capital;
  $("lc-year").textContent = fmtYear(mid);
  $("lc-dyn").textContent = d.name;
  $("lc-cap").textContent = capTxt; $("lc-cap").title = capTxt;
  $("lc-ev").textContent = events.length;
  $("lc-per").textContent = persons.length;
  const jb = $("lc-jump");
  if (jb) jb.onclick = () => { stopPlay(); setWindow(d.start, d.end, true); };
  // E：选中实体时展示关联（取现有 ADJ，最多 4 条，点击可选中并聚焦），仅用现有数据不编造
  const relBox = $("lc-rel");
  if (relBox) {
    const fid = state.focusId;
    if (fid && BY_ID[fid] && typeof ADJ !== "undefined" && ADJ[fid] && ADJ[fid].length) {
      const rels = ADJ[fid].slice(0, 4);
      const inWin = (oid) => { const o = BY_ID[oid]; if (!o) return false; const y = entityYearOf(o); return y != null && y >= s && y <= e; };
      const relTitle = BY_ID[fid] ? `${esc(BY_ID[fid].name)} → 关联` : "关联";
      relBox.innerHTML = `<div class='lc-rel-t'>${relTitle}</div>` + rels.map(a => {
        const o = BY_ID[a.other]; if (!o) return "";
        return `<button type="button" class="lc-rel-i" data-id="${o.id}" title="${esc(o.name)}">${esc(o.name)}${a.dir === "out" ? " →" : " ←"}${typeof a.r === "string" ? esc(a.r) : ""}</button>`;
      }).join("") + (rels.some(a => !inWin(a.other)) ? "<div class='lc-rel-off'>部分关联不在当前时间窗</div>" : "");
      relBox.querySelectorAll(".lc-rel-i").forEach(b => b.addEventListener("click", () => {
        select(b.dataset.id, { source: "roam", depth: 1 }); if (window.Roam3D && Roam3D.focusEntity) Roam3D.focusEntity(b.dataset.id); openDetail(b.dataset.id);
      }));
    } else relBox.innerHTML = "";
  }
  fitRoamPanels();
}
/* 桌面：左下联动卡会因选中后的“关联”列表而变高；地形面板高度随之让位，保证永不覆盖卡片。 */
function fitRoamPanels() {
  const panel = $("terrain-panel"), card = $("link-card");
  if (!panel || !card) return;
  if (window.innerWidth <= 767) { panel.style.maxHeight = ""; return; }
  const pr = panel.getBoundingClientRect(), cr = card.getBoundingClientRect();
  if (!pr.height || !cr.height || getComputedStyle(card).visibility === "hidden") return;
  panel.style.maxHeight = Math.max(0, Math.floor(cr.top - pr.top - 8)) + "px";
}
// 字体加载、沉浸切换和关联行换行均可单独改变可用高度。
const roamPanelObserver = new ResizeObserver(fitRoamPanels);
roamPanelObserver.observe($("link-card"));
roamPanelObserver.observe($("roam-gl").parentElement);
// V54 初始化修复：供 roam3d 在置 active / onReady 时回调，按当前窗口重建标记与都城标签
window.__roamRender = () => renderRoam(true);
// 奇数窗宽时中点在半年度，按右侧整数年显示。避免两端分别四舍五入导致焦点多一年。
function centerRoamWindow(y, width) {
  // 触及时间轴端点时对称缩窗，保持原有 20 年最小跨度。
  const target = clamp(Math.round(y), T_MIN + 10, T_MAX - 10);
  const span = Math.min(width, 2 * (target - T_MIN), 2 * (T_MAX - target) + 1);
  const start = target - Math.ceil(span / 2);
  setWindow(start, start + span, true);
}
function setWindow(s, e, force) {
  s = clamp(Math.round(s), T_MIN, T_MAX - 20);
  e = clamp(Math.round(e), s + 20, T_MAX);
  tStart.value = s; tEnd.value = e;
  renderRoam(force !== false);
}
function enforceRange(which) {
  let s = +tStart.value, e = +tEnd.value;
  if (s > e - 20) {
    if (which === "start") { s = e - 20; tStart.value = s; }
    else { e = s + 20; tEnd.value = e; }
  }
  renderRoam(true);
}
tStart.addEventListener("input", () => { stopPlay(); enforceRange("start"); });
tEnd.addEventListener("input", () => { stopPlay(); enforceRange("end"); });

/* 朝代条与刻度（完整到 1912） */
const BAND_COLORS = ["#6b5a3e", "#7a5c34", "#8a4a3a", "#6e6236", "#5d6b4a", "#4f6b5e", "#4a5f6b", "#5a4f6b", "#8a6a34", "#6b4a4a", "#4f5a6b", "#6b563e", "#54604a"];
function pct(y) { return (y - T_MIN) / (T_MAX - T_MIN) * 100; }
function buildTimeline() {
  const bands = $("dynasty-bands");
  bands.style.setProperty("--fc-space", pct(Math.min(...DYNASTIES.map(d => d.start))) + "%");
  DYNASTIES.forEach((d, i) => {
    const el = document.createElement("div");
    el.className = "band";
    el.style.left = pct(d.start) + "%";
    el.style.width = (pct(d.end) - pct(d.start)) + "%";
    el.style.background = BAND_COLORS[i % BAND_COLORS.length];
    el.textContent = d.name;
    el.title = d.name + " " + fmtYear(d.start) + " — " + fmtYear(d.end) + " · 都城：" + d.capital;
    el.addEventListener("click", () => { stopPlay(); setWindow(d.start, d.end); });
    bands.appendChild(el);
    const opt = document.createElement("option");
    opt.value = i; opt.textContent = d.name + "（" + fmtShort(d.start) + "–" + fmtShort(d.end) + "）";
    $("dynasty-jump").appendChild(opt);
  });
  const ticks = $("ticks");
  [-1000, -800, -400, 0, 400, 800, 1200, 1600, 1800, 1900].forEach(y => {
    const el = document.createElement("span");
    el.className = "tick";
    el.style.left = pct(y) + "%";
    el.textContent = y < 0 ? "前" + (-y) : (y === 0 ? "元年" : y);
    ticks.appendChild(el);
  });
}
$("dynasty-jump").addEventListener("change", e => {
  const i = e.target.value;
  if (i === "") return;
  stopPlay();
  const d = DYNASTIES[+i];
  setWindow(d.start, d.end);
  e.target.value = "";
});

/* 轨道点击跳转（保持窗宽，居中到点击年份） */
$("timeline-click").addEventListener("click", e => {
  const rect = e.currentTarget.getBoundingClientRect();
  const year = T_MIN + ((e.clientX - rect.left) / rect.width) * (T_MAX - T_MIN);
  const w = +tEnd.value - +tStart.value;
  stopPlay();
  centerRoamWindow(Math.round(year), w);
});

/* V55 · 拖动整段时间窗、滚轮缩放、年份精确定位 */
const timeWindowDrag = $("time-window-drag");
let windowDrag = null;
function timelineYearAt(clientX) {
  const rect = $("timeline-click").getBoundingClientRect();
  return T_MIN + clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1) * (T_MAX - T_MIN);
}
function syncWindowDrag() {
  if (!timeWindowDrag) return;
  const s = +tStart.value, e = +tEnd.value;
  const left = pct(s), w = Math.max(0, pct(e) - pct(s));
  timeWindowDrag.style.left = left + "%";
  timeWindowDrag.style.width = w + "%";           // V51-1：拖拽热区=整条高亮窗口，不再只是 24px 把手
  timeWindowDrag.style.transform = "none";
  timeWindowDrag.style.setProperty("--window-width", "100%");
  timeWindowDrag.setAttribute("aria-valuenow", String(Math.round((s + e) / 2)));
  timeWindowDrag.setAttribute("aria-valuetext", fmtYear(s) + " 至 " + fmtYear(e));
}
let _tlHintT = null;
function tlHint(text) {
  const host = $("timeline"); let el = $("tl-hint");
  if (!el) { el = document.createElement("div"); el.id = "tl-hint"; el.className = "tl-hint"; el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite"); (host || document.body).appendChild(el); }
  el.textContent = text; el.classList.add("show");
  clearTimeout(_tlHintT); _tlHintT = setTimeout(() => el.classList.remove("show"), 1600);
}
if (timeWindowDrag) {
  timeWindowDrag.addEventListener("pointerdown", e => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    stopPlay();
    const s = +tStart.value, en = +tEnd.value;
    windowDrag = { pointerId: e.pointerId, x: e.clientX, start: s, end: en, moved: false };
    timeWindowDrag.setPointerCapture(e.pointerId);
    timeWindowDrag.classList.add("is-dragging");
    e.preventDefault();
  });
  timeWindowDrag.addEventListener("pointermove", e => {
    if (!windowDrag || e.pointerId !== windowDrag.pointerId) return;
    const dx = e.clientX - windowDrag.x;
    if (Math.abs(dx) > 2) windowDrag.moved = true;
    if (!windowDrag.moved) return;
    const rect = $("timeline-click").getBoundingClientRect();
    const delta = dx / Math.max(1, rect.width) * (T_MAX - T_MIN);
    const width = windowDrag.end - windowDrag.start;
    let s = windowDrag.start + delta;
    s = clamp(s, T_MIN, T_MAX - width);
    setWindow(s, s + width, true);
  });
  const endWindowDrag = e => {
    if (!windowDrag || e.pointerId !== windowDrag.pointerId) return;
    const hadMoved = windowDrag.moved;
    windowDrag = null;
    timeWindowDrag.classList.remove("is-dragging");
    syncWindowDrag();
    if (hadMoved) {
      const s = +tStart.value, en = +tEnd.value;
      tlHint("已定位 " + fmtYear(s) + " — " + fmtYear(en) + "（焦点年 " + fmtYear(Math.round((s + en) / 2)) + "）");
    }
  };
  timeWindowDrag.addEventListener("pointerup", endWindowDrag);
  timeWindowDrag.addEventListener("pointercancel", endWindowDrag);
  timeWindowDrag.addEventListener("lostpointercapture", () => {
    windowDrag = null;
    timeWindowDrag.classList.remove("is-dragging");
  });
  timeWindowDrag.addEventListener("keydown", e => {
    if (!["ArrowLeft","ArrowRight","PageUp","PageDown","Home","End"].includes(e.key)) return;
    e.preventDefault(); stopPlay();
    const width = +tEnd.value - +tStart.value;
    const step = e.shiftKey || e.key.startsWith("Page") ? Math.max(10, width * .25) : 1;
    let start = +tStart.value;
    if (e.key === "Home") start = T_MIN;
    else if (e.key === "End") start = T_MAX - width;
    else start += (e.key === "ArrowLeft" || e.key === "PageDown" ? -step : step);
    start = clamp(start, T_MIN, T_MAX - width);
    setWindow(start, start + width, true);
  });
}
$("time-window-drag").parentElement.addEventListener("wheel", e => {
  if (e.target === tStart || e.target === tEnd) return;
  e.preventDefault(); stopPlay();
  const oldStart = +tStart.value, oldEnd = +tEnd.value, oldWidth = oldEnd - oldStart;
  const anchor = timelineYearAt(e.clientX);
  const ratio = clamp((anchor - oldStart) / oldWidth, 0, 1);
  const factor = e.deltaY > 0 ? 1.2 : .8;
  const width = clamp(oldWidth * factor, 20, T_MAX - T_MIN);
  const start = anchor - ratio * width;
  setWindow(start, start + width, true);
}, { passive: false });
function parseYear(raw) {
  const s = String(raw == null ? "" : raw).trim().replace(/[０-９]/g, c => String(c.charCodeAt(0) - 0xFF10)).replace(/[，,、\s]/g, "").replace(/年$/, "");
  if (!s) return null;
  if (s === "元" || s === "公元元" || s === "公元") return 0; // “元年 / 公元元年 / 公元” 归 0（已剥离尾部“年”）
  let m;
  // 公元前/前/BC/BCE + 数字
  if ((m = s.match(/^(?:公元前|前|bc|bce)[.\-]*(\d+)$/i))) return -Number(m[1]);
  // 公元后/公元/后/ad/ce + 数字
  if ((m = s.match(/^(?:公元后|公元|西元|后|ad|ce)[.\-]*(\d+)$/i))) return Number(m[1]);
  // 纯数字（含前导负号），负数视为公元前
  if ((m = s.match(/^[+\-]?\d+$/))) return Number(m[0]);
  // 结尾式 "600前" / "600bc"
  if ((m = s.match(/^(\d+)(?:前|bc|bce)$/i))) return -Number(m[1]);
  return null;
}
function jumpToYear(raw) {
  const input = $("year-jump-input");
  const year = parseYear(raw);
  if (year === null || !Number.isFinite(year)) {
    input.setCustomValidity("请输入有效年份，如：-600 / 公元前600年 / 前600年 / 600年");
    input.reportValidity(); return;
  }
  input.setCustomValidity("");
  const y = clamp(Math.round(year), T_MIN, T_MAX);
  const width = Math.min(T_MAX - T_MIN, Math.max(20, +tEnd.value - +tStart.value));
  centerRoamWindow(y, width);
  input.value = fmtYear(Math.round((+tStart.value + +tEnd.value) / 2));
}
$("year-jump-btn").addEventListener("click", () => jumpToYear($("year-jump-input").value));
$("year-jump-input").addEventListener("keydown", e => {
  if (e.key === "Enter") { e.preventDefault(); jumpToYear(e.currentTarget.value); }
});
$("time-reset-btn").addEventListener("click", () => { stopPlay(); setWindow(T_MIN, T_MAX, true); });
function exportCurrentWindow() {
  const start = +tStart.value, end = +tEnd.value;
  const entities = ENTITIES.filter(e => {
    const y = e.type === "person" ? (e.birth ?? e.year ?? T_MIN) : (e.year ?? T_MIN);
    const last = e.type === "person" ? (e.death ?? y) : y;
    return last >= start && y <= end;
  }).map(e => ({
    id: e.id, name: e.name, type: e.type,
    year: e.year ?? null, dynasty: e.dynasty ?? null
  }));
  const payload = {
    format: "huaxia-star-river-time-window",
    version: "V55",
    exportedAt: new Date().toISOString(),
    window: { start, end, label: fmtYear(start) + " 至 " + fmtYear(end) },
    entityCount: entities.length,
    entities
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "huaxia-time-window-" + start + "-" + end + ".json";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  const status = $("export-status");
  if (status) {
    status.textContent = "已导出 " + entities.length + " 条当前时间窗口记录";
    setTimeout(() => { status.textContent = ""; }, 2400);
  }
}
$("export-window-btn").addEventListener("click", exportCurrentWindow);



/* 步进与下一事件 */
function shiftWindow(d) {
  stopPlay();
  setWindow(+tStart.value + d, +tEnd.value + d);
}
$("roam-prev").addEventListener("click", () => shiftWindow(-5));
$("roam-next").addEventListener("click", () => shiftWindow(5));
function nextEvent() {
  stopPlay();
  const e = +tEnd.value;
  const ev = ENTITIES.filter(x => x.type === "event" && x.year > e).sort((a, b) => a.year - b.year)[0];
  if (!ev) {
    const btn = $("roam-next-event");
    btn.textContent = "已是最后";
    setTimeout(() => { btn.textContent = "下一事件 ⏭"; }, 1200);
    return;
  }
  setWindow(ev.year - 25, ev.year + 25);
}
$("roam-next-event").addEventListener("click", nextEvent);

/* ── 疆域图层：懒加载 + 300ms 淡入淡出 + 朝代浮层 + hover 提示 + 降级 ── */
let territoryLayer = null, terrCur = null, terrNext = null, terrAnim = null;
let currentTerrName = null, territoriesReady = false, territoriesRequested = false, overlayTs = null;
function loadTerritories() {
  if (territoriesReady || territoriesRequested) return;
  territoriesRequested = true;
  if (typeof TERRITORIES !== "undefined") { initTerritoryLayer(); document.dispatchEvent(new CustomEvent("territories:ready", { detail: { count: TERRITORIES.length } })); if (window.Roam3D) Roam3D.onReady(); return; }
  const s = document.createElement("script");
  s.src = "territories.js?v=55";
  s.onload = () => { initTerritoryLayer(); document.dispatchEvent(new CustomEvent("territories:ready", { detail: { count: TERRITORIES.length } })); if (window.Roam3D) Roam3D.onReady(); };
  s.onerror = () => {
    const note = document.querySelector(".map-note");
    if (note) note.textContent = "疆域数据未加载，显示示意轮廓";
    window.Roam3D?.onTerritoryError?.();
  };
  document.head.appendChild(s);
}
/* v30 任务1：永久兜底——加载 2s 后漫游视图仍无帧则重新 ensure 一次（不销毁 context） */
setTimeout(() => {
  const cv = document.getElementById("roam-gl");
  if (state.view === "roam" && cv && (!cv.dataset.frames || cv.dataset.frames === "0")) {
    console.warn("[roam3d] no frames 2s after load, re-ensure once");
    if (window.Roam3D && Roam3D.reensure) Roam3D.reensure();
  }
}, 2000);
function terrPolys(t) { return t.polygons || [{ label: null, points: t.points || [] }]; }
function fillTerrGroup(g, t) {
  g.innerHTML = "";
  const polys = terrPolys(t);
  polys.forEach((p, bi) => {
    const L = polys.length > 1 ? [55, 44, 64][bi % 3] : 55;
    const pts = p.points.map(q => projX(q[0]).toFixed(1) + "," + projY(q[1]).toFixed(1)).join(" ");
    svgEl("polygon", {
      points: pts,
      fill: `hsla(${t.hue},45%,${L}%,0.18)`,
      stroke: `hsl(${t.hue},50%,${Math.min(78, L + 22)}%)`,
      "stroke-width": 1.5, "stroke-linejoin": "round"
    }, g);
    if (p.label) {
      let cx = 0, cy = 0;
      p.points.forEach(q => { cx += q[0]; cy += q[1]; });
      cx /= p.points.length; cy /= p.points.length;
      const tx = svgEl("text", { x: projX(cx), y: projY(cy), fill: `hsl(${t.hue},55%,75%)`, "font-size": 13, "text-anchor": "middle" }, g);
      tx.textContent = p.label;
    }
  });
}
function initTerritoryLayer() {
  if (territoriesReady || typeof TERRITORIES === "undefined") return;
  territoriesReady = true;
  territoryLayer = svgEl("g", {}, null);
  mapSvg.insertBefore(territoryLayer, dynMarkers);
  terrCur = svgEl("g", { opacity: 0 }, territoryLayer);
  terrNext = svgEl("g", { opacity: 0 }, territoryLayer);
  const tip = $("map-tip");
  territoryLayer.addEventListener("pointermove", e => {
    if (!currentTerrName) return;
    const d = DYNASTIES.find(x => x.name === currentTerrName);
    const t = TERRITORIES.find(x => x.name === currentTerrName);
    if (!d || !t) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    tip.innerHTML = `<b>${esc(d.name)}</b> ${fmtYear(d.start)} — ${fmtYear(d.end)}<br>${esc(d.summary)}<br><span class="tip-src">${esc(t.source)}</span>`;
    tip.style.left = Math.min(e.clientX - rect.left + 14, rect.width - 280) + "px";
    tip.style.top = (e.clientY - rect.top + 14) + "px";
    tip.classList.remove("hidden");
  });
  territoryLayer.addEventListener("pointerleave", () => tip.classList.add("hidden"));
  updateTerritory((+tStart.value + +tEnd.value) / 2, false);
}
function updateTerritory(year, animate) {
  if (!territoriesReady) return;
  const d = dynastyOfApp(Math.round(year));
  const t = TERRITORIES.find(x => x.name === d.name);
  // 并存期与三维层使用同一判定。进入无图时期，取消旧过渡并清空两层。
  if ((t?.name ?? null) === currentTerrName) return;
  if (terrAnim != null) { cancelAnimationFrame(terrAnim); terrAnim = null; }
  $("map-tip").classList.add("hidden");
  if (!t) {
    currentTerrName = null;
    for (const g of [terrCur, terrNext]) { g.replaceChildren(); g.setAttribute("opacity", "0"); }
    $("dynasty-overlay").classList.add("hidden");
    return;
  }
  currentTerrName = t.name;
  if (!animate || REDUCED || terrCur.getAttribute("opacity") === "0") {
    fillTerrGroup(terrCur, t);
    terrCur.setAttribute("opacity", "1");
    terrNext.setAttribute("opacity", "0");
  } else {
    fillTerrGroup(terrNext, t);
    const start = performance.now();
    const step = now => {
      const k = Math.min(1, (now - start) / 300);
      terrNext.setAttribute("opacity", String(k));
      terrCur.setAttribute("opacity", String(1 - k));
      if (k < 1) terrAnim = requestAnimationFrame(step);
      else {
        const tmp = terrCur; terrCur = terrNext; terrNext = tmp;
        terrNext.setAttribute("opacity", "0");
        terrAnim = null;
      }
    };
    terrAnim = requestAnimationFrame(step);
  }
  // 朝代名浮层
  const ov = $("dynasty-overlay");
  ov.textContent = t.name + "　" + fmtYear(t.start) + " — " + fmtYear(t.end);
  ov.classList.remove("hidden");
  ov.setAttribute("opacity", "1");
  overlayTs = performance.now();
  const fade = now => {
    const el = now - overlayTs;
    if (el < 1400) { ov.style.opacity = "1"; requestAnimationFrame(fade); }
    else if (el < 1900) { ov.style.opacity = String(1 - (el - 1400) / 500); requestAnimationFrame(fade); }
    else { ov.classList.add("hidden"); ov.style.opacity = "1"; }
  };
  requestAnimationFrame(fade);
}

/* ── 时间轴事件锚点行：同年近邻聚簇，点击展开 ── */
function buildEventRow() {
  const row = $("event-row");
  row.innerHTML = "";
  const evs = ENTITIES.filter(e => e.type === "event").sort((a, b) => a.year - b.year);
  // B：有界时间跨度锚定簇（不链式），按宽度自动选 span；双泳道 i%2；同泳道中心距 = 2·span·(rowW/总年) ≥ 点宽+余量
  const rowW = row.clientWidth || 1040;
  const span = Math.max(40, Math.min(150, Math.round(52000 / rowW)));
  const clusters = [];
  evs.forEach(e => {
    const c = clusters[clusters.length - 1];
    if (c && e.year - c.first <= span) c.items.push(e);
    else clusters.push({ first: e.year, items: [e] });
  });
  const laneH = Math.max(14, Math.round((row.clientHeight || 38) - 14));
  clusters.forEach((c, i) => {
    const lane = i % 2;
    const lp = pct(c.first);
    const el = document.createElement("button");
    el.className = "ev-dot" + (c.items.length > 1 ? " cluster" : "");
    el.style.left = lp + "%";
    el.style.top = (lane * laneH) + "px";
    el.title = c.items.map(e => fmtShort(e.year) + " " + e.name).join("、");
    el.setAttribute("aria-label", el.title);
    if (c.items.length > 1) el.textContent = c.items.length;
    el.addEventListener("click", ev => {
      ev.stopPropagation();
      if (c.items.length === 1) {
        select(c.items[0].id, { source: "roam", depth: 1 });
        if (window.Roam3D && Roam3D.focusEntity) Roam3D.focusEntity(c.items[0].id);
        openDetail(c.items[0].id);
      } else showEventPop(c);
    });
    row.appendChild(el);
  });
}
function showEventPop(c) {
  const pop = $("event-pop");
  pop.innerHTML = c.items.map(e => `<div class="ep-item" data-id="${e.id}" role="button" tabindex="0">${fmtShort(e.year)}　${esc(e.name)}</div>`).join("");
  pop.style.left = clamp(pct(c.first), 2, 88) + "%";
  pop.classList.remove("hidden");
  pop.querySelectorAll(".ep-item").forEach(el => {
    const go = () => { pop.classList.add("hidden"); select(el.dataset.id, { source: "roam", depth: 1 }); if (window.Roam3D && Roam3D.focusEntity) Roam3D.focusEntity(el.dataset.id); openDetail(el.dataset.id); };
    el.addEventListener("click", go);
    el.addEventListener("keydown", ev => { if (ev.key === "Enter") go(); });
  });
}
document.addEventListener("click", e => {
  if (!e.target.closest("#event-pop") && !e.target.closest(".ev-dot")) $("event-pop").classList.add("hidden");
});

/* 自动漫游：节拍制（1x=400ms/事件，2x=200ms，0.5x=800ms），逐事件推进不跳过 */
let playing = false, playRAF = null, lastTs = null, beatAcc = 0;
function stopPlay() {
  playing = false;
  $("play-btn").textContent = "▶ 漫游";
  $("play-btn").classList.remove("playing");
  if (playRAF) cancelAnimationFrame(playRAF);
  playRAF = null; lastTs = null; beatAcc = 0;
}
function playStep(ts) {
  if (!playing) return;
  if (lastTs == null) lastTs = ts;
  const dt = Math.min(0.1, (ts - lastTs) / 1000);
  lastTs = ts;
  beatAcc += dt * 1000;
  const beatMs = 400 / (+$("play-speed").value || 1);
  if (beatAcc >= beatMs) {
    beatAcc = 0;
    const e = +tEnd.value;
    const ev = ENTITIES.filter(x => x.type === "event" && x.year > e).sort((a, b) => a.year - b.year)[0];
    if (!ev) { stopPlay(); return; }
    setWindow(ev.year - 25, ev.year + 25);
  }
  playRAF = requestAnimationFrame(playStep);
}
$("play-btn").addEventListener("click", () => {
  if (playing) { stopPlay(); return; }
  if (REDUCED) { nextEvent(); return; }
  playing = true;
  $("play-btn").textContent = "⏸ 暂停";
  $("play-btn").classList.add("playing");
  if (+tEnd.value >= T_MAX - 30) setWindow(-1070, -1020);
  lastTs = null; beatAcc = 0;
  playRAF = requestAnimationFrame(playStep);
});

/* 页面隐藏：暂停播放与图谱 rAF */
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    stopPlay();
    if (graphRAF) { cancelAnimationFrame(graphRAF); graphRAF = null; }
  } else {
    kickGraph();
    if (state.view === "roam") renderRoam(true);
  }
});

/* ═══════════ 视图三：图谱问答（多轮 / 流式 / 可停止 / 可重试） ═══════════ */
const chatBox = $("chat-messages");
const chatHistory = [];
let chatBusy = false, currentJob = null;

const SYSTEM_PROMPT =
  "你是「华夏星河」历史文化科普平台的助手。请优先依据提供的知识图谱资料回答；资料不足时可用可靠的历史通识补充，但必须准确、不得虚构人物关系与年代。" +
  "用简体中文回答，条理清晰，一般控制在 300 字以内。年代请写具体年份（公元前写作“公元前X年”）。" +
  "若问题超出历史范畴，请礼貌说明并引导回历史文化话题。";
const STRICT_PROMPT =
  "你是「华夏星河」历史文化科普平台的助手，处于严格模式：只依据提供的知识图谱资料回答。" +
  "资料不足时明确回答“当前图谱资料不足，无法确认”，并建议可以问的相关问题；不得补充图谱之外的内容，不得虚构。" +
  "用简体中文回答，条理清晰，一般控制在 300 字以内。年代请写具体年份（公元前写作“公元前X年”）。";

/* 最小安全 Markdown：先转义，禁原始 HTML；链接仅 http/https + noopener */
function mdRender(text) {
  const inline = s => s
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  const lines = esc(String(text)).split("\n");
  let html = "", inCode = false, codeBuf = [], listType = null, para = [];
  const flushPara = () => { if (para.length) { html += "<p>" + inline(para.join(" ")) + "</p>"; para = []; } };
  const closeList = () => { if (listType) { html += "</" + listType + ">"; listType = null; } };
  for (const line of lines) {
    if (/^```/.test(line.trim())) {
      if (inCode) { html += "<pre><code>" + codeBuf.join("\n") + "</code></pre>"; codeBuf = []; inCode = false; }
      else { flushPara(); closeList(); inCode = true; }
      continue;
    }
    if (inCode) { codeBuf.push(line); continue; }
    const h = line.match(/^(#{1,3})\s+(.*)$/);
    if (h) { flushPara(); closeList(); const lv = h[1].length; html += "<h" + lv + ">" + inline(h[2]) + "</h" + lv + ">"; continue; }
    const ul = line.match(/^\s*[-*]\s+(.*)$/);
    const ol = line.match(/^\s*\d+[.、]\s+(.*)$/);
    if (ul || ol) {
      flushPara();
      const t = ul ? "ul" : "ol";
      if (listType !== t) { closeList(); html += "<" + t + ">"; listType = t; }
      html += "<li>" + inline((ul || ol)[1]) + "</li>";
      continue;
    }
    closeList();
    if (!line.trim()) { flushPara(); continue; }
    para.push(line.trim());
  }
  if (inCode) html += "<pre><code>" + codeBuf.join("\n") + "</code></pre>";
  flushPara(); closeList();
  return html;
}

let scrollPending = false;
function scrollChat() {
  if (scrollPending) return;
  scrollPending = true;
  requestAnimationFrame(() => { scrollPending = false; chatBox.scrollTop = chatBox.scrollHeight; });
}
function addMsg(role, text) {
  const div = document.createElement("div");
  div.className = "msg " + role;
  div.textContent = text;
  chatBox.appendChild(div);
  scrollChat();
  return div;
}
function renderSources(div, result) {
  const triples = result.triples || [];
  const links = (result.entityLinks || []).filter(id => !triples.some(r => r.s === id || r.t === id));
  if (!triples.length && !links.length) return;
  const toggle = document.createElement("span");
  toggle.className = "src-toggle";
  const n = triples.length;
  toggle.textContent = `▾ 本条依据 ${n} 条图谱关系` + (links.length ? `（另含 ${links.length} 个相关实体）` : "");
  const box = document.createElement("div");
  box.className = "src-box"; // 默认展开：来源是站点卖点，不再藏起来
  triples.forEach(rel => {
    const s = BY_ID[rel.s], t = BY_ID[rel.t];
    const line = document.createElement("span");
    line.className = "triple capsule";
    line.innerHTML = `<span class="ent-link" data-id="${s.id}" role="button" tabindex="0">${esc(s.name)}</span><span class="cap-r">${esc(rel.r)}</span><span class="ent-link" data-id="${t.id}" role="button" tabindex="0">${esc(t.name)}</span>` +
      (s.source ? `<span class="src-cite" role="button" tabindex="0" data-src="${esc(s.source)}" data-aboutid="${s.id}">${esc(s.source)}</span>` : "");
    box.appendChild(line);
  });
  links.forEach(id => {
    const line = document.createElement("span");
    line.className = "triple";
    line.innerHTML = `· <span class="ent-link" data-id="${id}" role="button" tabindex="0">${esc(BY_ID[id].name)}</span>`;
    box.appendChild(line);
  });
  if (result.engine === "llm") {
    const note = document.createElement("span");
    note.className = "src-note";
    note.textContent = $("strict-mode").checked
      ? "严格模式：回答仅依据上述图谱资料。"
      : "以上为图谱检索依据；大模型回答可能包含图谱外的通识补充，未逐句核验。";
    box.appendChild(note);
  }
  toggle.addEventListener("click", () => {
    box.classList.toggle("hidden");
    toggle.textContent = (box.classList.contains("hidden") ? "▸" : "▾") + ` 本条依据 ${n} 条图谱关系` + (links.length ? `（另含 ${links.length} 个相关实体）` : "");
  });
  box.querySelectorAll(".ent-link").forEach(el => {
    el.addEventListener("click", () => focusNode(el.dataset.id));
    el.addEventListener("keydown", ev => { if (ev.key === "Enter") focusNode(el.dataset.id); });
  });
  box.querySelectorAll(".src-cite").forEach(el => {
    const expand = () => {
      let note = el.nextElementSibling;
      if (note && note.classList.contains("cite-note")) { note.remove(); return; }
      note = document.createElement("span");
      note.className = "cite-note";
      const about = BY_ID[el.dataset.aboutid];
      note.textContent = el.dataset.src + "：记" + (about ? about.name : "") + (about ? "相关史事——" + about.desc.slice(0, 48) + "…" : "相关史事。");
      el.insertAdjacentElement("afterend", note);
    };
    el.addEventListener("click", expand);
    el.addEventListener("keydown", ev => { if (ev.key === "Enter") expand(); });
  });
  div.appendChild(toggle);
  div.appendChild(box);
}
function engineTag(div, result) {
  const tag = document.createElement("div");
  tag.className = "engine-tag";
  tag.textContent = result.engine === "llm"
    ? "⚡ 大模型 · " + (result.model || "") + (result.stopped ? "（已停止）" : "")
    : "◈ 内置图谱引擎" + (result.note ? "（" + result.note + "）" : "");
  div.appendChild(tag);
}
function msgActions(div, text) {
  const bar = document.createElement("div");
  bar.className = "msg-actions";
  const copy = document.createElement("button");
  copy.textContent = "复制";
  copy.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(text); copy.textContent = "已复制 ✓"; }
    catch (e) { copy.textContent = "复制失败"; }
    setTimeout(() => { copy.textContent = "复制"; }, 1500);
  });
  const regen = document.createElement("button");
  regen.textContent = "重新生成";
  regen.addEventListener("click", () => { if (!chatBusy) askChat(div.dataset.q || text, { retry: true }); });
  bar.appendChild(copy); bar.appendChild(regen);
  div.appendChild(bar);
}
function finalizeAi(div, text, result) {
  div.className = "msg ai md";
  div.innerHTML = mdRender(text);
  renderSources(div, result);
  engineTag(div, result);
  msgActions(div, text);
  $("chat-live").textContent = text.slice(0, 200);
  scrollChat();
}
function setBusy(b) {
  chatBusy = b;
  $("chat-send").disabled = b;
  $("chat-stop").classList.toggle("hidden", !b);
}
$("chat-stop").addEventListener("click", () => {
  if (!currentJob) return;
  currentJob.stoppedByUser = true;
  if (currentJob.ctrl) currentJob.ctrl.abort();
  if (currentJob.timer) { clearInterval(currentJob.timer); currentJob.finish(); }
});

function buildMessages(q, contextText) {
  const sys = $("strict-mode").checked ? STRICT_PROMPT : SYSTEM_PROMPT;
  let hist = chatHistory.slice(-11, -1); // 去掉当前问题，取最近 ≤10 轮
  let total = hist.reduce((s, m) => s + m.content.length, 0);
  while (hist.length && total > 6000) { total -= hist[0].content.length; hist = hist.slice(1); }
  return [
    { role: "system", content: sys },
    ...hist,
    { role: "user", content: "知识图谱资料：\n" + (contextText || "（未检索到直接相关实体）") + "\n\n用户问题：" + q }
  ];
}

async function callLLMClient(cfg, messages, onChunk, signal) {
  const base = cfg.baseUrl.replace(/\/+$/, "");
  const endpoint = /\/chat\/completions$/.test(base) ? base : base + "/chat/completions";
  const resp = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": "Bearer " + cfg.apiKey },
    body: JSON.stringify({ model: cfg.model, stream: true, temperature: 0.3, max_tokens: 1024, messages }),
    signal
  });
  if (!resp.ok) {
    let detail = "HTTP " + resp.status;
    try {
      const j = await resp.json();
      if (j && j.error && j.error.message) detail += "：" + String(j.error.message).slice(0, 100);
    } catch (e) { /* 非 JSON 错误体 */ }
    throw new Error(detail);
  }
  const ct = (resp.headers.get && resp.headers.get("content-type")) || "";
  if (!ct.includes("text/event-stream")) {
    const j = await resp.json();
    const t = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
    if (!t) throw new Error("模型未返回内容");
    onChunk(String(t));
    return String(t);
  }
  const reader = resp.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "", raw = "", full = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const chunk = decoder.decode(value, { stream: true });
    raw += chunk;
    buffer = (buffer + chunk).replace(/\r\n/g, "\n");
    let idx;
    while ((idx = buffer.indexOf("\n\n")) !== -1) {
      const event = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      for (const line of event.split("\n")) {
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (data === "[DONE]") continue;
        try {
          const j = JSON.parse(data);
          const delta = j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content;
          if (delta) { full += delta; onChunk(full); }
        } catch (e) { /* 不完整片段 */ }
      }
    }
  }
  if (!full && raw.trim().startsWith("{")) {
    try {
      const j = JSON.parse(raw);
      const t = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
      if (t) { onChunk(String(t)); return String(t); }
    } catch (e) { /* 忽略 */ }
  }
  if (!full) throw new Error("模型未返回内容");
  return full;
}

async function askChat(rawQ, opts = {}) {
  const q = String(rawQ || "").trim();
  if (!q || chatBusy) return;
  setBusy(true);
  if (!opts.retry) { addMsg("user", q); chatHistory.push({ role: "user", content: q }); }
  const cfg = loadCfg();
  const useLLM = llmActive();
  const ai = addMsg("ai", useLLM ? "正在检索图谱并请求大模型…" : "正在检索图谱…");
  ai.dataset.q = q;
  const job = { stoppedByUser: false, ctrl: null, timer: null, partial: "" };
  currentJob = job;

  if (!useLLM) {
    const result = answer(q);
    result.engine = "graph";
    const finish = () => {
      finalizeAi(ai, result.text, result);
      chatHistory.push({ role: "assistant", content: result.text });
      setBusy(false); currentJob = null;
    };
    if (REDUCED) { finish(); return; }
    let i = 0;
    job.finish = finish;
    job.timer = setInterval(() => {
      i += 6;
      ai.textContent = result.text.slice(0, i);
      scrollChat();
      if (i >= result.text.length) { clearInterval(job.timer); finish(); }
    }, 16);
    return;
  }

  const retrieval = retrieveContext(q);
  const messages = buildMessages(q, retrieval.contextText);
  job.ctrl = new AbortController();
  const to = setTimeout(() => { if (!job.stoppedByUser) job.timedOut = true; job.ctrl.abort(); }, 60000);
  try {
    const text = await callLLMClient(cfg, messages, partial => {
      job.partial = partial; ai.textContent = partial; scrollChat();
    }, job.ctrl.signal);
    clearTimeout(to);
    const result = { text, triples: retrieval.triples, entityLinks: retrieval.entities, engine: "llm", model: cfg.model };
    finalizeAi(ai, text, result);
    chatHistory.push({ role: "assistant", content: text });
    setBusy(false); currentJob = null;
  } catch (err) {
    clearTimeout(to);
    if (job.stoppedByUser) {
      const text = job.partial || "（已停止生成）";
      const result = { text, triples: retrieval.triples, entityLinks: retrieval.entities, engine: "llm", model: cfg.model, stopped: true };
      finalizeAi(ai, text, result);
      chatHistory.push({ role: "assistant", content: text });
      setBusy(false); currentJob = null;
      return;
    }
    const rawMsg = String((err && err.message) || "未知错误");
    const reason = job.timedOut ? "请求超时（60秒），已自动回退图谱引擎"
      : /HTTP 401|HTTP 403/.test(rawMsg) ? "API Key 无效或已过期（401/403），请检查模型设置；已自动回退图谱引擎"
      : /HTTP 429/.test(rawMsg) ? "服务商限流（429），请稍后重试；已自动回退图谱引擎"
      : /fetch|network|load failed/i.test(rawMsg) ? "网络失败或跨域限制，请确认服务商支持浏览器直连；已自动回退图谱引擎"
      : rawMsg.slice(0, 80) + "；已自动回退图谱引擎";
    const errDiv = document.createElement("div");
    errDiv.className = "msg error";
    errDiv.appendChild(document.createTextNode("大模型调用失败：" + reason));
    const bar = document.createElement("div");
    bar.className = "msg-actions";
    const rb = document.createElement("button");
    rb.textContent = "重试";
    rb.addEventListener("click", () => { errDiv.remove(); askChat(q, { retry: true }); });
    bar.appendChild(rb);
    errDiv.appendChild(bar);
    chatBox.appendChild(errDiv);
    scrollChat();
    const fb = answer(q);
    fb.engine = "graph";
    fb.note = "大模型失败回退";
    const fbDiv = addMsg("ai", "");
    fbDiv.dataset.q = q;
    finalizeAi(fbDiv, fb.text, fb);
    chatHistory.push({ role: "assistant", content: fb.text });
    setBusy(false); currentJob = null;
  }
}

$("chat-form").addEventListener("submit", e => {
  e.preventDefault();
  const input = $("chat-text");
  askChat(input.value);
  input.value = "";
});
$("strict-mode").addEventListener("change", e => {
  try { localStorage.setItem("hx-strict", e.target.checked ? "1" : ""); } catch (err) { /* 隐私模式 */ }
});

/* ── 模型设置（Key 不回填 / 测试连接 / 会话保存 / 清除确认） ── */
const PROVIDERS = [
  { name: "DeepSeek（支持浏览器直连）", baseUrl: "https://api.deepseek.com/v1", model: "deepseek-chat" },
  { name: "OpenRouter（支持浏览器直连）", baseUrl: "https://openrouter.ai/api/v1", model: "deepseek/deepseek-chat" },
  { name: "通义千问（阿里云百炼兼容模式）", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", model: "qwen-plus" },
  { name: "OpenAI", baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" },
  { name: "Moonshot（Kimi）", baseUrl: "https://api.moonshot.cn/v1", model: "moonshot-v1-8k" },
  { name: "自定义（OpenAI 兼容）", baseUrl: "", model: "" }
];
function loadCfg() {
  try {
    const s = sessionStorage.getItem("hx-llm-cfg");
    if (s) return JSON.parse(s);
  } catch (e) { /* 忽略 */ }
  try {
    const l = localStorage.getItem("hx-llm-cfg");
    if (l) return JSON.parse(l);
  } catch (e) { /* 忽略 */ }
  return null;
}
function cfgReady(cfg) { return cfg && cfg.apiKey && cfg.baseUrl && cfg.model; }
function advancedOn() { try { return localStorage.getItem("hx-advanced") === "1"; } catch (e) { return false; } }
function llmActive() { return cfgReady(loadCfg()) && advancedOn(); }
function cfgStorage() {
  try { if (sessionStorage.getItem("hx-llm-cfg")) return "session"; } catch (e) { /* 忽略 */ }
  return "local";
}
function refreshCfgStatus() {
  const cfg = loadCfg();
  if (llmActive()) {
    $("cfg-status").textContent = "进阶模式已开启：" + cfg.model + "（Key 仅存于本机浏览器" + (cfgStorage() === "session" ? "，仅本次会话" : "") + "，只发往你填写的 Base URL，本站不做中转）";
  } else if (cfgReady(cfg)) {
    $("cfg-status").textContent = "已保存大模型配置，但未开启进阶模式 —— 当前仍由图谱引擎回答（不消耗 Key）。";
  } else {
    $("cfg-status").textContent = "默认图谱引擎：不配 Key 也能用。接入大模型后可追问、可扩展（在模型设置中开启进阶模式）。";
  }
}
function setTestStatus(text, cls) {
  const el = $("cfg-test-status");
  el.textContent = text;
  el.className = "cfg-test-status" + (cls ? " " + cls : "");
}
async function testCfg(cfg) {
  const ctrl = new AbortController();
  const to = setTimeout(() => ctrl.abort(), 15000);
  try {
    const base = String(cfg.baseUrl || "").trim().replace(/\/+$/, "");
    if (!/^https:\/\//i.test(base)) throw new Error("接口地址必须为 https");
    const endpoint = /\/chat\/completions$/.test(base) ? base : base + "/chat/completions";
    const resp = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + String(cfg.apiKey).trim() },
      body: JSON.stringify({ model: String(cfg.model).trim(), stream: false, max_tokens: 8, messages: [{ role: "user", content: "你好" }] }),
      signal: ctrl.signal
    });
    if (!resp.ok) {
      let d = "HTTP " + resp.status;
      try { const j = await resp.json(); if (j && j.error && j.error.message) d += "：" + String(j.error.message).slice(0, 80); } catch (e) { /* 忽略 */ }
      throw new Error(d);
    }
    const j = await resp.json();
    if (!j || !j.choices) throw new Error("响应格式异常（非 OpenAI 兼容）");
    return { ok: true };
  } catch (e) {
    const msg = (e && e.name === "AbortError") ? "连接超时（15秒）" : String((e && e.message) || e).slice(0, 100);
    return { ok: false, msg };
  } finally { clearTimeout(to); }
}
let cfgReturnFocus = null;
function openCfgModal() {
  cfgReturnFocus = document.activeElement;
  const cfg = loadCfg();
  const sel = $("cfg-provider");
  if (cfg) {
    $("cfg-baseurl").value = cfg.baseUrl || "";
    $("cfg-model").value = cfg.model || "";
    const idx = PROVIDERS.findIndex(p => p.baseUrl === cfg.baseUrl);
    sel.value = idx >= 0 ? idx : PROVIDERS.length - 1;
  }
  $("cfg-key").value = ""; // 不回填已保存 Key
  $("cfg-key-state").textContent = cfg && cfg.apiKey ? "已保存（••••），留空不修改" : "";
  $("cfg-advanced").checked = advancedOn();
  const storeVal = cfg ? cfgStorage() : "session";
  document.querySelector('input[name="cfg-store"][value="' + storeVal + '"]').checked = true;
  setTestStatus("");
  $("cfg-modal").classList.remove("hidden");
  $("cfg-close").focus();
}
function closeCfgModal() {
  $("cfg-modal").classList.add("hidden");
  if (cfgReturnFocus && cfgReturnFocus.focus) cfgReturnFocus.focus();
  cfgReturnFocus = null;
}
(function initSettings() {
  const sel = $("cfg-provider");
  PROVIDERS.forEach((p, i) => {
    const o = document.createElement("option");
    o.value = i; o.textContent = p.name;
    sel.appendChild(o);
  });
  sel.addEventListener("change", () => {
    const p = PROVIDERS[+sel.value];
    $("cfg-baseurl").value = p.baseUrl;
    $("cfg-model").value = p.model;
  });
  $("cfg-open").addEventListener("click", openCfgModal);
  $("cfg-close").addEventListener("click", closeCfgModal);
  $("cfg-modal").addEventListener("click", e => { if (e.target === $("cfg-modal")) closeCfgModal(); });
  $("cfg-modal").addEventListener("keydown", e => {
    if (e.key === "Escape") { closeCfgModal(); e.stopPropagation(); }
    trapFocus($("cfg-modal").querySelector(".modal"), e);
  });
  function formCfg() {
    const saved = loadCfg();
    const keyInput = $("cfg-key").value.trim();
    return {
      baseUrl: $("cfg-baseurl").value.trim().replace(/\/+$/, ""),
      model: $("cfg-model").value.trim(),
      apiKey: keyInput || (saved ? saved.apiKey : "")
    };
  }
  $("cfg-test").addEventListener("click", async () => {
    const cfg = formCfg();
    if (!cfg.apiKey) { setTestStatus("请先填写 API Key。", "err"); return; }
    if (!cfg.baseUrl || !cfg.model) { setTestStatus("请填写接口地址与模型名称。", "err"); return; }
    setTestStatus("正在测试连接…");
    $("cfg-test").disabled = true;
    const r = await testCfg(cfg);
    $("cfg-test").disabled = false;
    setTestStatus(r.ok ? "连接成功 ✓ 接口可用。" : "连接失败：" + r.msg, r.ok ? "ok" : "err");
  });
  $("cfg-save").addEventListener("click", async () => {
    const cfg = formCfg();
    if (!cfg.apiKey) { setTestStatus("请填写 API Key（或保留已保存的 Key）。", "err"); return; }
    if (!cfg.baseUrl || !cfg.model) { setTestStatus("请填写接口地址与模型名称。", "err"); return; }
    setTestStatus("保存前测试连接…");
    $("cfg-save").disabled = true;
    const r = await testCfg(cfg);
    $("cfg-save").disabled = false;
    if (!r.ok) { setTestStatus("连接失败，未保存：" + r.msg, "err"); return; }
    const store = document.querySelector('input[name="cfg-store"]:checked').value;
    if (store === "local" && !window.confirm("长期保存会把 API Key 留在本机浏览器 localStorage 中，共用电脑存在泄露风险。确定长期保存？")) return;
    try {
      if (store === "session") {
        sessionStorage.setItem("hx-llm-cfg", JSON.stringify(cfg));
        localStorage.removeItem("hx-llm-cfg");
      } else {
        localStorage.setItem("hx-llm-cfg", JSON.stringify(cfg));
        sessionStorage.removeItem("hx-llm-cfg");
      }
      localStorage.setItem("hx-advanced", $("cfg-advanced").checked ? "1" : "");
    } catch (e) { setTestStatus("保存失败：浏览器存储不可用。", "err"); return; }
    refreshCfgStatus();
    closeCfgModal();
  });
  $("cfg-advanced").addEventListener("change", e => {
    try { localStorage.setItem("hx-advanced", e.target.checked ? "1" : ""); } catch (err) { /* 忽略 */ }
    refreshCfgStatus();
  });
  $("cfg-clear").addEventListener("click", () => {
    if (!window.confirm("确定清除已保存的模型配置与 API Key？")) return;
    try { localStorage.removeItem("hx-llm-cfg"); sessionStorage.removeItem("hx-llm-cfg"); } catch (e) { /* 忽略 */ }
    $("cfg-key").value = "";
    $("cfg-key-state").textContent = "";
    refreshCfgStatus();
    setTestStatus("已清除配置。", "ok");
  });
  refreshCfgStatus();
})();

/* ═══════════ 初始化 ═══════════ */
buildMapBase();
buildTimeline();
buildEventRow();
try { $("strict-mode").checked = localStorage.getItem("hx-strict") === "1"; } catch (e) { /* 忽略 */ }
hashLock = true;
applyHash(parseHash());
hashLock = false;
resizeGraph();
fitView();
drawGraph();
if (state.view === "graph" && state.focusId) centerOn(state.focusId);
const SITE_VERSION = "V55 综合版";
const SITE_UPDATED = "2026-12-20";
// 计数随数据变化，勿硬编码。
$("foot-text").textContent =
  `历史知识图谱：${ENTITIES.length} 个实体 · ${RELATIONS.length} 条关系 · 全朝代目录 ${DYNASTY_CATALOG.length} 项（含并存政权）· 历史编年、同期对照与史料档案。疆域轮廓为时代级示意，争议年代与边界需结合史料核验。 · ${SITE_VERSION} · ${SITE_UPDATED}`;

const SUGGESTS = [
  "玄奘是谁？",
  "唐朝有哪些诗人？",
  "公元前221年发生了什么？"
];
SUGGESTS.forEach(s => {
  const b = document.createElement("button");
  b.className = "suggest";
  b.textContent = s;
  b.addEventListener("click", () => askChat(s));
  $("chat-suggest").appendChild(b);
});
addMsg("ai", `你好，我是星河问答。默认由内置图谱引擎回答（${ENTITIES.length} 个实体、${RELATIONS.length} 条关系），不配 Key 也能用，答案附结论、证据三元组与出典。\n\n在「模型设置」开启进阶模式后，可接入大模型追问与扩展。支持多轮追问（如“他是谁”“那唐朝呢”“还有呢”）。\n\n点下方示例问题即可开始。`);
/* 移动端键盘弹出时保证输入框可见 */
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", () => {
    if (state.view === "chat") $("chat-form").scrollIntoView({ block: "end" });
    if (state.view === "roam") buildEventRow(); // D：宽度变化后按新宽度重建锚点，保持 0 重叠
    if (state.view === "roam") requestAnimationFrame(fitRoamPanels);
  });
}

/* 首屏同步图例与播报 */
syncLegend();
announceGraph();

/* ═══════════ V25.0 关系路径探索器（BFS，不修改历史数据/不改动 qa.js） ═══════════ */
(function initRelPathExplorer(){
  if (typeof ADJ === "undefined" || typeof BY_ID === "undefined") return;

  /* 名称 → id 索引（e.name 优先，alias 兜底） */
  const NAME_TO_ID = {};
  ENTITIES.forEach(e => {
    if (e.name) NAME_TO_ID[e.name] = e.id;
  });
  ENTITIES.forEach(e => {
    (e.alias || []).forEach(a => { if (a && !(a in NAME_TO_ID)) NAME_TO_ID[a] = e.id; });
  });

  const dlg = $("relpath-dialog");
  const mask = $("relpath-mask");
  if (!dlg || !mask) return;
  const btnOpen = $("btn-rel-path");
  const inpStart = $("relpath-start");
  const inpEnd = $("relpath-end");
  const btnFind = $("relpath-find");
  const btnSwap = $("relpath-swap");
  const btnClose = $("relpath-close");
  const btnDismiss = $("relpath-dismiss");
  const result = $("relpath-result");

  /* 一次性填充 datalist（避免频繁改动） */
  const dl = $("relpath-names");
  if (dl && !dl.dataset.filled) {
    const frag = document.createDocumentFragment();
    ENTITIES.forEach(e => {
      const opt = document.createElement("option");
      opt.value = e.name;
      frag.appendChild(opt);
    });
    dl.appendChild(frag);
    dl.dataset.filled = "1";
  }

  let relpathTrigger = null;

  function openRelPath(){
    if (!dlg.hidden) return;
    relpathTrigger = document.activeElement;
    // 若当前已选中，自动填入起点
    if (state.focusId && BY_ID[state.focusId] && inpStart && !inpStart.value.trim()) {
      inpStart.value = BY_ID[state.focusId].name;
    }
    mask.hidden = false;
    dlg.hidden = false;
    // 焦点进入对话框
    requestAnimationFrame(() => {
      (inpStart && inpStart.value ? inpEnd : inpStart) || dlg;
      const target = (inpStart && inpStart.value) ? inpEnd : inpStart;
      if (target && typeof target.focus === "function") target.focus();
    });
  }
  function closeRelPath(returnFocus){
    if (dlg.hidden) return;
    dlg.hidden = true;
    mask.hidden = true;
    if (returnFocus !== false) {
      const prev = relpathTrigger;
      relpathTrigger = null;
      if (prev && prev.isConnected && prev.getClientRects().length && typeof prev.focus === "function") {
        try { prev.focus(); } catch(_) {}
      } else if (btnOpen) {
        try { btnOpen.focus(); } catch(_) {}
      }
    }
  }

  /* 无向 BFS，返回步骤链 [{from,to,r,forward,rel}]；未连通返回 null；同节点/非法由调用方处理 */
  function bfsRelPath(startId, endId){
    if (startId === endId) return [];
    const prev = { };
    prev[startId] = null;
    const q = [startId];
    let hit = false;
    while (q.length) {
      const cur = q.shift();
      if (cur === endId) { hit = true; break; }
      const adj = ADJ[cur] || [];
      for (let i = 0; i < adj.length; i++) {
        const a = adj[i];
        if (a.other in prev) continue;
        // dir "out" 表示 cur 是 rel.s、other 是 rel.t；"in" 反之
        prev[a.other] = { from: cur, r: a.r, forward: (a.dir === "out"), rel: a.rel };
        if (Object.keys(prev).length > 2000) break; // 安全上限（实体总量小）
        q.push(a.other);
      }
    }
    if (!hit) return null;
    const steps = [];
    let node = endId;
    while (prev[node]) {
      const pe = prev[node];
      steps.unshift({ from: pe.from, to: node, r: pe.r, forward: pe.forward, rel: pe.rel });
      node = pe.from;
    }
    return steps;
  }

  function renderMsg(kind, html){
    result.innerHTML = `<div class="rp-err rp-${kind}">${html}</div>`;
  }
  function clearResult(){ result.innerHTML = ""; }

  function doFind(){
    const sRaw = (inpStart.value || "").trim();
    const eRaw = (inpEnd.value || "").trim();
    if (!sRaw && !eRaw) { renderMsg("empty", "请填写起点与终点。"); return; }
    if (!sRaw) { renderMsg("empty", "请填写起点。"); return; }
    if (!eRaw) { renderMsg("empty", "请填写终点。"); return; }
    const sid = NAME_TO_ID[sRaw];
    const tid = NAME_TO_ID[eRaw];
    if (!sid && !tid) {
      renderMsg("unknown", `起点“${esc(sRaw)}”与终点“${esc(eRaw)}”在图谱中都不存在。`); return;
    }
    if (!sid) { renderMsg("unknown", `起点“${esc(sRaw)}”在图谱中不存在。`); return; }
    if (!tid) { renderMsg("unknown", `终点“${esc(eRaw)}”在图谱中不存在。`); return; }
    if (sid === tid) { renderMsg("same", "起点与终点相同，请选择不同实体。"); return; }

    let steps;
    try { steps = bfsRelPath(sid, tid); }
    catch (err) { renderMsg("error", "路径搜索出错，请稍后再试。"); return; }
    if (!steps) { renderMsg("disconnected", "未找到连接路径：当前关系资料中该两实体暂无关联链。"); return; }
    if (!steps.length) { renderMsg("same", "起点与终点相同，请选择不同实体。"); return; }

    // 渲染链条
    const hops = steps.length;
    let html = `<div class="rp-hops">相隔 <b>${hops}</b> 跳 · 最短关系链：</div>`;
    html += `<div class="rp-line">`;
    html += `<button type="button" class="rp-name" data-id="${steps[0].from}">${esc(BY_ID[steps[0].from].name)}</button>`;
    for (const st of steps) {
      const relName = st.r;
      const arrow = st.forward
        ? `<span class="rp-edge">—<b>${esc(relName)}</b>→</span>`
        : `<span class="rp-edge">←<b>${esc(relName)}</b>—</span>`;
      html += arrow;
      html += `<button type="button" class="rp-name" data-id="${st.to}">${esc(BY_ID[st.to].name)}</button>`;
    }
    html += `</div>`;
    html += `<p class="rp-note">仅表示现有资料中的关联链，不代表因果或史实结论。</p>`;
    result.innerHTML = html;

    // 绑定点击：进入详情（关对话框 → 选择实体 → 打开抽屉）
    result.querySelectorAll(".rp-name").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.id;
        closeRelPath(false);
        try {
          select(id, { source: "graph", depth: 1 });
        } catch(_){}
        try {
          openDetail(id);
        } catch(_){}
      });
    });
  }

  function doSwap(){
    const a = inpStart.value, b = inpEnd.value;
    inpStart.value = b; inpEnd.value = a;
    inpStart.focus();
  }

  if (btnOpen) btnOpen.addEventListener("click", openRelPath);
  if (btnFind) btnFind.addEventListener("click", doFind);
  if (btnSwap) btnSwap.addEventListener("click", doSwap);
  if (btnClose) btnClose.addEventListener("click", () => closeRelPath(true));
  if (btnDismiss) btnDismiss.addEventListener("click", () => closeRelPath(true));
  if (mask) mask.addEventListener("click", () => closeRelPath(true));
  [inpStart, inpEnd].forEach(inp => {
    if (!inp) return;
    inp.addEventListener("keydown", ev => {
      if (ev.key === "Enter") { ev.preventDefault(); doFind(); }
    });
  });
  dlg.addEventListener("keydown", ev => {
    if (ev.key === "Escape") { ev.stopPropagation(); ev.preventDefault(); closeRelPath(true); return; }
    trapFocus(dlg, ev);
  });
})();

