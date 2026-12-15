/* 华夏星河 · 视觉令牌 v2（V28「年代带」）
   ─────────────────────────────────────────────────────────────
   单一事实来源：颜色 / 尺寸 / 线型 / 时间标尺 / 动效都在这里，
   app.js 只取值，不自己写死颜色与像素。

   v2 相对 v1 的三处重做：
   1) 配色：六段时代改为等亮度、等彩度的暖冷交替序列，追加「近代」窄段，
      让 1840 后的辛亥革命不再掉进「无时代」的中性色；
   2) 边型：从「按 kind 平铺」改为四族语法（因果 / 参与 / 地点 / 关联），
      每族有自己的颜色、线宽、虚线节奏与是否带箭头，130 条 related 压到 α.13；
   3) 新增 CLOCK：真实年份 → 世界横坐标的分段时间标尺，每段宽度按该时代
      实体密度手工配平（不是线性时间轴），供布局与底部时间轴共用。
   纯数据 + 纯函数，不碰 DOM；浏览器挂 window.VIZ，Node 可直接求值。 */
(function (root) {
  "use strict";

  /* ── 时代：颜色 + 时间跨度 + 轴上宽度 ──────────────────────
     from/to 决定「归属」（颜色），viewFrom 决定「轴上的起点」：
     先秦从 -3000 起算，但语料最早只到 -1046，轴上从 -1100 开画，
     否则左侧会有 1900 年空白。w 是该段在轴上的相对宽度（世界单位），
     按该时代实体数量配平（39/33/15/14/19/14/1），不是等分年数。 */
  const ERA = [
    { name: "先秦", from: -3000, to: -222, viewFrom: -1100, color: "#D9A63F", w: 560 },
    { name: "秦汉", from: -221, to: 220, viewFrom: -221, color: "#C05A48", w: 480 },
    { name: "魏晋", from: 221, to: 580, viewFrom: 221, color: "#8874B5", w: 320 },
    { name: "隋唐", from: 581, to: 907, viewFrom: 581, color: "#E08A46", w: 310 },
    { name: "宋元", from: 908, to: 1368, viewFrom: 908, color: "#43919F", w: 350 },
    { name: "明清", from: 1369, to: 1840, viewFrom: 1369, color: "#749461", w: 310 },
    { name: "近代", from: 1841, to: 1912, viewFrom: 1841, color: "#8E8579", w: 110 }
  ];
  const ERA_ORDER = ERA.map(e => e.name);

  /* 地点 / 典籍不参与时代编码：靠形状区分，用低彩度中性色 */
  const NEUTRAL = { place: "#5E7B80", work: "#9C9482" };

  /* 无年份时的朝代兜底（本语料仅 3 条） */
  const DYNASTY_ERA = {
    先秦: "先秦", 西周: "先秦", "西周—春秋": "先秦", 春秋: "先秦", 战国: "先秦",
    秦: "秦汉", 汉: "秦汉", 西汉: "秦汉", 东汉: "秦汉",
    三国: "魏晋", 两晋: "魏晋", 南北朝: "魏晋", 魏: "魏晋", 北魏: "魏晋", 蜀: "魏晋", 吴: "魏晋",
    隋: "隋唐", 唐: "隋唐", 五代: "隋唐", 五代十国: "隋唐",
    宋: "宋元", 北宋: "宋元", 南宋: "宋元", 辽: "宋元", 西夏: "宋元", 金: "宋元", 元: "宋元",
    明: "明清", 清: "明清", 后金: "明清", 近代: "近代"
  };

  /* ── 节点：屏幕恒定尺寸 ──────────────────────────────────
     半径是「屏幕像素」，绘制时除以 cam.scale 换回世界坐标，
     所以缩放到 0.2 倍时小点仍然 3.6px，不会糊成一片。 */
  const NODE = {
    r1: 3.6,
    r24: [4.6, 5.2, 5.8],
    r5: 7.4,
    hubMinDeg: 8,
    /* 光晕：[半径倍数, 透明度]，由内到外两圈，只给枢纽 */
    halo: [[2.2, 0.12], [3.4, 0.06]],
    stroke: 1.5,
    /* 点击热区下限：屏幕半径 8px（直径 16px），触屏也够 */
    minHitRadius: 8
  };

  /* ── 标签胶囊 ──────────────────────────────────────────────
     grid 是避让节拍：竖向 18（一行高）、横向 96（一个词宽单位）。 */
  const LABEL = {
    font: 12,
    lh: 18,
    pad: 6,
    radius: 7,
    bg: "rgba(11,10,8,.88)",
    border: "rgba(96,78,54,.45)",
    /* 标签描边取节点时代色的低透明度，形成「同色回声」 */
    borderAlpha: 0.32,
    gap: 2,
    cell: 6,
    grid: [96, 18],
    priorityDeg: 6,
    allAtScale: 0.8,
    focusBorder: "#E9C46A"
  };

  /* ── 边：四族语法 ─────────────────────────────────────────
     因果：最重，实线 + 箭头，暖橘；
     参与：常用但语义弱，细实线，低透明；
     地点：都城 / 路线 / 生地，青灰虚线（「移动」的视觉隐喻）；
     关联：占 50% 的噪声，细点线压到几乎不可见，只在悬停时浮起。 */
  const EDGE = {
    cause: { color: "#E4865B", width: 2.0, dash: null, alpha: 0.85, arrow: true, curve: 0.05 },
    act: { color: "#9A8F7C", width: 1.0, dash: null, alpha: 0.30, arrow: false, curve: 0.04 },
    place: { color: "#4F8894", width: 1.0, dash: [5, 4], alpha: 0.45, arrow: false, curve: 0.06 },
    related: { color: "#7C7264", width: 1.0, dash: [1, 3], alpha: 0.13, arrow: false, curve: 0 },
    other: { color: "#6E6455", width: 1.0, dash: null, alpha: 0.12, arrow: false, curve: 0 }
  };

  /* v1 遗留 kind → 四族；v2 的 social / inherit 归入「关联」 */
  const KIND_ALIAS = {
    capital: "place",
    route: "place",
    birthplace: "place",
    participant: "act",
    author: "act",
    result: "cause",
    social: "related",
    inherit: "related"
  };

  const MOTION = { hover: 150, layout: 700, click: 200 };

  /* 投影模式：画布不像 CSS 那样能靠声明放大，得在绘制时乘系数 */
  const PROJECTOR = { label: 1.4, edge: 1.5, node: 1.1 };

  /* ── 时间轴（屏幕空间，固定在画布底部） ───────────────────
     h 不含在图的可用高度里：fitView 会先扣掉它，节点不会被轴压住。 */
  const AXIS = {
    h: 66,
    bandY: 32,
    bandH: 18,
    densityY: 12,
    densityH: 14,
    font: 11,
    tick: 4,
    labelY: 61,
    bg: "rgba(9,8,6,.94)",
    line: "rgba(233,196,106,.14)"
  };

  /* ── 分段时间标尺 ─────────────────────────────────────────
     每段宽度固定、年数不同，因此轴上「一年」的像素宽度随时代变化：
     先秦 878 年占 800 单位，近代 71 年占 150 单位。刻度按真实年份画，
     标签也写真实年份，非线性的失真因此是可见、可解释的。 */
  const GAP = 20;
  const BANDS = [];
  (function buildBands() {
    let acc = 0;
    for (let i = 0; i < ERA.length; i++) {
      if (i) acc += GAP;
      const e = ERA[i];
      BANDS.push({
        name: e.name,
        color: e.color,
        from: e.viewFrom,
        to: e.to,
        x0: acc,
        x1: acc + e.w
      });
      acc += e.w;
    }
    BANDS.total = acc;
  })();
  const SPAN = BANDS.total;

  /* ── 纯函数 ──────────────────────────────────────────────── */

  /* #RRGGBB + alpha → rgba()，用于给时代色派生出淡底/描边 */
  function hexA(hex, a) {
    const h = hex.replace("#", "");
    const n = h.length === 3
      ? h.split("").map(c => parseInt(c + c, 16))
      : [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    return "rgba(" + n[0] + "," + n[1] + "," + n[2] + "," + a + ")";
  }

  function eraOfYear(y) {
    if (!Number.isFinite(y)) return null;
    for (let i = 0; i < ERA.length; i++) if (y >= ERA[i].from && y <= ERA[i].to) return ERA[i].name;
    return null;
  }

  /* 归档年份：人物取生年（缺则卒年），事件取 year，制度取 startYear */
  function yearOf(e) {
    if (!e || !e.type) return null;
    if (e.type === "person") {
      if (Number.isFinite(e.birth)) return e.birth;
      if (Number.isFinite(e.death)) return e.death;
      return null;
    }
    if (e.type === "event") {
      if (Number.isFinite(e.year)) return e.year;
      if (Number.isFinite(e.startYear)) return e.startYear;
      return null;
    }
    if (e.type === "institution") {
      return Number.isFinite(e.startYear) ? e.startYear : null;
    }
    return null;
  }

  function eraOf(e) {
    if (!e) return null;
    if (e.type === "place" || e.type === "work") return null;
    const byYear = eraOfYear(yearOf(e));
    if (byYear) return byYear;
    if (e.dynasty && DYNASTY_ERA[e.dynasty]) return DYNASTY_ERA[e.dynasty];
    return null;
  }

  function colorOf(e) {
    if (!e) return "#8A7A5E";
    if (e.type === "place") return NEUTRAL.place;
    if (e.type === "work") return NEUTRAL.work;
    const name = eraOf(e);
    for (let i = 0; i < ERA.length; i++) if (ERA[i].name === name) return ERA[i].color;
    return "#8A7A5E"; // 无年份且朝代不在表内：中性砂色，绝不臆造时代
  }

  function colorOfEra(name) {
    for (let i = 0; i < ERA.length; i++) if (ERA[i].name === name) return ERA[i].color;
    return "#8A7A5E";
  }

  function radiusOf(deg) {
    const d = Number.isFinite(deg) ? deg : 0;
    if (d <= 1) return NODE.r1;
    if (d <= 4) return NODE.r24[Math.min(2, Math.max(0, d - 2))];
    return NODE.r5;
  }

  function haloOf(deg) {
    return (Number.isFinite(deg) && deg >= NODE.hubMinDeg) ? NODE.halo : [];
  }

  function edgeStyle(rel) {
    let k = rel && rel.kind;
    if (k && KIND_ALIAS[k]) k = KIND_ALIAS[k];
    return EDGE[k] || EDGE.other;
  }

  /**
   * 年份 → 世界横坐标。超出 [-1100, 1912] 的年份贴边。
   * @param {number} y
   * @returns {number}
   */
  function yearToX(y) {
    if (!Number.isFinite(y)) return 0;
    const b0 = BANDS[0], bn = BANDS[BANDS.length - 1];
    if (y <= b0.from) return b0.x0 - SPAN / 2;
    if (y >= bn.to) return bn.x1 - SPAN / 2;
    for (let i = 0; i < BANDS.length; i++) {
      const b = BANDS[i];
      if (y >= b.from && y <= b.to) {
        const k = (y - b.from) / Math.max(1, b.to - b.from);
        return (b.x0 + k * (b.x1 - b.x0)) - SPAN / 2;
      }
    }
    return 0;
  }

  /** 世界横坐标 → 年份（时间轴悬停用） */
  function xToYear(x) {
    const wx = x + SPAN / 2;
    for (let i = 0; i < BANDS.length; i++) {
      const b = BANDS[i];
      if (wx >= b.x0 && wx <= b.x1) {
        const k = (wx - b.x0) / Math.max(1, b.x1 - b.x0);
        return { year: Math.round(b.from + k * (b.to - b.from)), era: b.name, k };
      }
    }
    return null;
  }

  /** 时代在轴上的 [x0,x1]（世界坐标，已居中） */
  function bandRange(name) {
    for (let i = 0; i < BANDS.length; i++) {
      if (BANDS[i].name === name) return { x0: BANDS[i].x0 - SPAN / 2, x1: BANDS[i].x1 - SPAN / 2 };
    }
    return null;
  }

  function isProjector() {
    return typeof document !== "undefined" && document.body.classList.contains("projector");
  }

  const VIZ = {
    version: "v28/2.0",
    palette: { bg: "#0B0A08", ink: "#F1E7D3", dim: "#A2957C", accent: "#E9C46A" },
    ERA: ERA,
    ERA_ORDER: ERA_ORDER,
    NEUTRAL: NEUTRAL,
    DYNASTY_ERA: DYNASTY_ERA,
    NODE: NODE,
    LABEL: LABEL,
    EDGE: EDGE,
    MOTION: MOTION,
    PROJECTOR: PROJECTOR,
    AXIS: AXIS,
    CLOCK: { bands: BANDS, span: SPAN, gap: GAP },
    eraOfYear: eraOfYear,
    yearOf: yearOf,
    eraOf: eraOf,
    colorOf: colorOf,
    colorOfEra: colorOfEra,
    radiusOf: radiusOf,
    haloOf: haloOf,
    edgeStyle: edgeStyle,
    yearToX: yearToX,
    xToYear: xToYear,
    bandRange: bandRange,
    hexA: hexA,
    isProjector: isProjector
  };

  root.VIZ = VIZ;
  if (typeof module !== "undefined" && module.exports) module.exports = VIZ;
})(typeof window !== "undefined" ? window : globalThis);
