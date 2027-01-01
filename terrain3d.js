/* 华夏星河 · terrain3d.js v6 — 真实高程 + 脊线细节 + 分层设色（WebGL1，无第三方库）
   数据：dem.js（640×356 Uint8 网格，无损 PNG 存储；terrarium z7，公有领域）
         detail.js（640² 脊线残差 PNG；移动端降采样 512）——片元法线扰动 → 锐利山脊纹理
   网格：DEM 全分辨率（OES_element_index_uint，22.8 万顶点）；无扩展/移动端抽稀 320×178
   法线：逐像素（v23 任务B）；材质 v26：分层设色色带 + 柔和光照 0.55+0.55*d + 水深渐变
   等高线：fwidth 抗锯齿、强度 0.10、仅 >900m（无 derivatives 扩展时关闭）
   水系：11 干流(1.6px) + 12 支流(1.0px) 白色 0.72 贴地 +0.02；12 湖泊填充 rgba(150,205,205,0.65)
   雾：绝对下限 (max(45,dist*1.6), max(140,dist*3.2)) —— 修 dist<30 黑屏
   接口兼容 v2-v5：init/resize/render/project/camera/heightAt/gridMax/landAt/world/updateVP/
   applyFog/decodeMask/elevAt/gl/viewProj/size/program/matMul/matInvert/HSCALE/SX/SZ/LNG* */
"use strict";
window.Terrain3D = (function () {
  const LNG0 = 60, LNG1 = 150, LAT0 = 5, LAT1 = 55;
  /* v41 §4：统一调色三件套（逐像素、不动色带常量）。§4.1/§11 要求对参考图达标：
     纯全局 dim/desat 理论下界 maxdiff≈28（高原需 G/B 增亮、海需整体压暗——方向冲突），
     故扩展为 每通道增益 + 高海拔平地 lift（高原）+ 陡坡压暗（山地），仍为统一管线。 */
  const GRADE = { g0: [0.723, 0.792, 0.763], lift: [1.248, 1.30, 1.28], dark: [0.68, 0.71, 0.74] }; // V53：用户折中档二次压暗，接近 V50
  const SEA_RAW = [0.37, 0.70, 0.68];
  function seaAdj() { return SEA_RAW.map((v, i) => v * GRADE.g0[i]); } // 海面：仅增益（eH=0/slope=0）
  let SEA_ADJ = seaAdj();
  function setGrade(cfg) { Object.assign(GRADE, cfg); SEA_ADJ = seaAdj(); }
  const SX = 0.45, SZ = 0.55;
  const HSCALE = 4.5;
  const METERS = 8000;
  const FOG_COLOR = [0.078, 0.063, 0.045];
  const MOBILE = (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) || window.innerWidth < 768;
  const LOW_GPU = (() => {
    try {
      const q = new URLSearchParams(location.search);
      return q.get("lowgpu") === "1" || q.get("perf") === "low";
    } catch (e) {
      return false;
    }
  })();
  let SOFTWARE = false; // 软件渲染器（SwiftShader 等）自动降一档网格/细节，真机 GPU 保持全规格
  const curve = e => Math.pow(Math.max(0, Math.min(1, e / METERS)), 1.25);
  /* v35 §3.2 长期诊断：__LAYER 逐层开关（默认全开）+ §4 stats 四元组 */
  window.__LAYER = Object.assign({ base: 1, patch: 1, hi: 1, rivers: 1, lakes: 1, coast: 1 }, window.__LAYER || {});
  function stats(name, verts, idx, stride) {
    stride = stride || 3;
    let maxY = -1e9, minY = 1e9, nan = 0, farTri = 0, maxSpan = 0;
    if (verts) {
      for (let i = 0; i < verts.length; i += stride) {
        const y = verts[i + 1];
        if (!isFinite(y)) { nan++; continue; }
        if (y > maxY) maxY = y;
        if (y < minY) minY = y;
      }
      if (idx) {
        for (let i = 0; i + 2 < idx.length; i += 3) {
          const a = idx[i] * stride, b = idx[i + 1] * stride, c = idx[i + 2] * stride;
          const d = Math.max(Math.hypot(verts[b] - verts[a], verts[a + 2] - verts[b + 2]),
            Math.hypot(verts[c] - verts[b], verts[b + 2] - verts[c + 2]),
            Math.hypot(verts[c] - verts[a], verts[a + 2] - verts[c + 2]));
          if (d > maxSpan) maxSpan = d;
          if (d > 4) farTri++;
        }
      }
    } else { maxY = -9; minY = -9; }
    const s = name + ":v" + (verts ? verts.length / stride : 0) + ":i" + (idx ? idx.length : 0) +
      ":max" + (verts ? maxY.toFixed(2) : "-") + ":min" + (verts ? minY.toFixed(2) : "-") +
      ":nan" + nan + ":farTri" + farTri + ":span" + maxSpan.toFixed(2);
    console.log("[geo]", s);
    if (canvas) canvas.dataset[name] = s;
    return s;
  }

  /* ── 资产解码（PNG → Uint8，浏览器原生 Image+canvas，无第三方库） ── */
  let D = null, cols = 0, rows = 0, elev = null, demBytes = null;
  let detailN = 0, ready = false, onReady = null;
  let detailBytes = null, surfTex = null, surfN = 0; // v23：R=高程 G=detail 合表 → 3 采样双梯度
  function pngToBytes(b64, w, h, cb) {
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement("canvas");
      cv.width = w; cv.height = h;
      const cx = cv.getContext("2d");
      cx.drawImage(img, 0, 0, w, h);
      const d = cx.getImageData(0, 0, w, h).data;
      const out = new Uint8Array(w * h);
      for (let i = 0; i < out.length; i++) out[i] = d[i * 4];
      cb(out);
    };
    img.onerror = () => cb(null);
    img.src = "data:image/png;base64," + b64;
  }
  function decode(cb, onError) {
    if (elev || typeof window.DEM3D === "undefined") { cb && cb(); return; }
    D = window.DEM3D;
    cols = D.nx; rows = D.ny;
    const finish = () => {
      ready = true; cb && cb(); if (onReady) onReady();
    };
    const loadDetail = () => {
      if (typeof window.DETAIL3D === "undefined") { buildSurfTex(); finish(); return; }
      const dn = (MOBILE || SOFTWARE || Number(navigator.deviceMemory || 4) <= 4) ? 512 : window.DETAIL3D.n;
      pngToBytes(window.DETAIL3D.png, dn, dn, out => {
        if (out) { detailBytes = out; detailN = dn; }
        buildSurfTex();
        finish();
      });
    };
    if (D.png) {
      pngToBytes(D.png, cols, rows, out => {
        if (!out) { onError?.(); return; }
        demBytes = out;
        elev = new Int16Array(cols * rows);
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
          elev[j * cols + i] = out[j * cols + i] * D.scale + D.offset;
        }
        loadDetail();
      });
    } else {
      const bin = atob(D.b64);
      demBytes = new Uint8Array(bin.length);
      elev = new Int16Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        demBytes[i] = bin.charCodeAt(i);
        elev[i] = demBytes[i] * D.scale + D.offset;
      }
      loadDetail();
    }
  }
  function elevAt(lng, lat) {
    if (!elev) return 0;
    const fx = (lng - LNG0) / (LNG1 - LNG0) * (cols - 1);
    const fy = (LAT1 - lat) / (LAT1 - LAT0) * (rows - 1);
    if (fx < 0 || fy < 0 || fx > cols - 1 || fy > rows - 1) return -4000;
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    const x1 = Math.min(x0 + 1, cols - 1), y1 = Math.min(y0 + 1, rows - 1);
    const tx = fx - x0, ty = fy - y0;
    const a = elev[y0 * cols + x0] * (1 - tx) + elev[y0 * cols + x1] * tx;
    const b = elev[y1 * cols + x0] * (1 - tx) + elev[y1 * cols + x1] * tx;
    return a * (1 - ty) + b * ty;
  }
  function heightAt(lng, lat) { return curve(elevAt(lng, lat)); }
  function gridMax(lng, lat) {
    const dlng = (LNG1 - LNG0) / (cols - 1), dlat = (LAT1 - LAT0) / (rows - 1);
    let m = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      m = Math.max(m, heightAt(lng + dx * dlng, lat + dy * dlat));
    }
    return m;
  }
  function landAt(lng, lat) { return elevAt(lng, lat) > 0; }
  function world(lng, lat, h) {
    const hh = (h == null ? heightAt(lng, lat) : h);
    return [(lng - 105) * SX, hh * HSCALE, (30 - lat) * SZ];
  }

  /* ── GL ── */
  let gl = null, canvas = null, hasDeriv = false, FRAG_PREC = "mediump";
  let renderMode = "uninitialized";
  function setRenderMode(mode) {
    renderMode = mode;
    if (canvas) {
      canvas.dataset.rendermode = mode;
      canvas.dataset.perfmode = LOW_GPU ? "low" : (SOFTWARE ? "software" : "full");
      canvas.dataset.maxlod = (LOW_GPU || SOFTWARE) ? "7" : "11";
    }
    window.__ROAM_RENDER_MODE = mode;
  }
  let prog = null, terrainBuf = null, terrainIdx = null, nIdx = 0, useU32 = false;
  let lineProg = null, coastBuf = null, nCoast = 0, seaProg = null, seaBuf = null; // v42：无限海平面（替代 v41 背景光晕）
  let scrProg = null, scrBuf = null; // v25 任务D：补丁区域屏幕掩码（排除基础网格双 overdraw）
  let riverMainBuf = null, nMain = 0, riverTribBuf = null, nTrib = 0, lakeBuf = null, nLake = 0, lakeEdgeBuf = null, nLakeEdge = 0;
  let wideProg = null, wideMainBuf = null, nWideMain = 0, wideTribBuf = null, nWideTrib = 0, wideLowBuf = null, nWideLow = 0; // v33 任务3：屏幕恒定像素宽河线
  let shadeTex = null;
  const FOV = 0.22; // v40 阶段3 §7：近正交取景（半角 0.11）
  // v40：fov 0.40→0.22 覆盖减半 → dist 按覆盖等价上调 ×1.4（47→66），pitch 1.05→1.18 更俯视
  const camera = { yaw: 0, pitch: 1.28, dist: 86, target: [-0.45, 3.0, -3.0] }; // v43 §2：中国中心(104E,35.45N)+dist 实测最优 86（112 的 77%）；84 以下贴 ladder 边界有补丁闪变，取 86
  const DEFAULT_VIEW = { target: [-0.45, 3.0, -3.0], dist: 86 }; // v43：首屏默认取景（roam3d 首次 switchTo 用，朝代切换仍按 bbox fit）
  let W = 1, H = 1, DPR = 1;
  let viewProj = new Float32Array(16);

  function sh(t, src) {
    const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function program(vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }

  const VS = `
    precision mediump float;
    attribute vec3 aPos; attribute float aE;
    uniform mat4 uVP; uniform vec2 uSXZ;
    varying float vE; varying vec3 vW; varying vec2 vLL;
    void main(){
      vE=aE; vW=aPos;
      vLL = vec2(aPos.x / uSXZ.x + 105.0, 30.0 - aPos.z / uSXZ.y); // v23 任务B：经纬度传片元
      gl_Position=uVP*vec4(aPos,1.0);
    }`;
  function fsSource() {
    const head = hasDeriv ? "#extension GL_OES_standard_derivatives : enable\n" : "";
    // v25 任务D：f 按 texel 密度自适应——细档 texel ≥1.5px 才启用，防 z9 近距亚像素噪点
    const fline = hasDeriv
      ? "float f = clamp(fwidth(vLL.x) / (uLL1.x - uLL0.x) * 4.5 / uTexel.x, 0.0, 1.0);"
      : "float f = uFarF;";
    // v32-A2：第三档高频细节门控——UV×12 折叠后单纹素 ≥1px 才参与（texel 密度法，与屏幕/DPR 无关）
    const nearGate = hasDeriv
      ? "float fNear = uNearOn * clamp((uLL1.x - uLL0.x) * uTexel.x / (12.0 * max(fwidth(vLL.x), 1e-7)) - 1.0, 0.0, 1.0);"
      : "float fNear = uNearOn * clamp(1.0 - uFarF * 2.0, 0.0, 1.0);";
    const contour = hasDeriv ? `
      if (eH > 900.0) {
        float stepH = eH < 1200.0 ? 200.0 : 500.0;
        float g = eH / stepH;
        float dd = abs(fract(g + 0.5) - 0.5);
        float density = fwidth(g);
        float aa = density * 1.5 + 0.01;
        float line = 1.0 - smoothstep(0.0, aa, dd);
        line *= 1.0 - smoothstep(0.12, 0.40, density);
        c *= 1.0 - 0.10 * line;
      }` : "";
    return head + `
    precision ${FRAG_PREC} float;
    varying mediump float vE; varying mediump vec3 vW; varying mediump vec2 vLL;
    uniform vec3 uEye; uniform vec2 uFog; uniform vec3 uFogColor; uniform float uNear;
    uniform sampler2D uSurf; uniform float uDetailAmt; uniform vec2 uTexel; uniform float uNK;
    uniform float uFarF; uniform float uAlpha; uniform float uNearOn; uniform float uFine3;
    uniform sampler2D uHi; uniform float uHiMix; uniform float uHiNOn; uniform vec2 uHiTx; uniform vec2 uHiNK; // v33 任务2：china-hi 8bit（32m/byte）1600×1200，73.2–135.2E/17.5–54N
    uniform vec2 uLL0; uniform vec2 uLL1; uniform vec2 uSXZ;
    uniform vec3 uSeaG; uniform vec4 uDEMB; // v41 §2.2：bbox 羽化（海面同色目标）
    uniform vec3 uG0; uniform vec3 uLift; uniform vec3 uDark; // v41 §4：增益/高原lift/陡坡每通道压暗
    void main(){
      vec3 c;
      float eHG = 0.0; // v41：陆面生效高程（调色 lift/压暗门控用，海面为 0）
      float sHG = 0.0; // v41：陆面坡度（高原平地低、陡坡山地高，海面为 0）
      if (vE <= 0.5) {
        discard; // v42 §5.1：海交给海平面（地形不再画海，杜绝海矩形硬边与 z-fighting）
      } else {
        // v23 任务B：逐像素法线（仅山地门控内采样；低地/海面平法线，单色无噪点且省带宽）
        vec2 uv = clamp(vec2((vLL.x - uLL0.x) / (uLL1.x - uLL0.x),
                             (uLL1.y - vLL.y) / (uLL1.y - uLL0.y)), 0.0, 1.0);
        vec3 n = vec3(0.0, 1.0, 0.0);
        float eH = vE; // v33 任务2：生效高程（hi 就绪时为混合值）
        if (vE > 150.0) {
          // 合表 3 采样：R 高程梯度 → 逐像素法线（任务B）；G 残差 → 双尺度细节（任务C）
          vec2 tx = uTexel;
          vec4 s0 = texture2D(uSurf, uv);
          vec4 sx = texture2D(uSurf, uv + vec2(tx.x, 0.0));
          vec4 sy = texture2D(uSurf, uv + vec2(0.0, tx.y));
          n = normalize(vec3(-(sx.r - s0.r) * uNK, 1.0, -(sy.r - s0.r) * uNK));
          // v24 任务C：粗=原 UV，细=UV×3（fract 防 clamp 边缘涂抹）；近细远粗，细档 0.35 权重
          ${fline}
          vec2 uvF = fract(uv * 3.0);
          vec4 f0 = texture2D(uSurf, uvF);
          vec4 fx = texture2D(uSurf, fract(uvF + vec2(tx.x * 3.0, 0.0)));
          vec4 fy = texture2D(uSurf, fract(uvF + vec2(0.0, tx.y * 3.0)));
          float gx = (sx.g - s0.g) * f + (fx.g - f0.g) * (1.0 - f) * 1.05 * uFine3; // 0.35×3：3× 尺度梯度链式补偿；v40 补丁 uFine3=0（其 G 已原生频率，×3 变 1px 棋盘噪声→针簇）
          float gy = (sy.g - s0.g) * f + (fy.g - f0.g) * (1.0 - f) * 1.05 * uFine3;
          ${nearGate}
          if (fNear > 0.01) {
            // v32-A2：第三档 UV×12（fract 防边缘涂抹），近距把细节推到与 z10 几何同频
            vec2 uv3 = fract(uv * 12.0);
            vec4 t0 = texture2D(uSurf, uv3);
            vec4 txx = texture2D(uSurf, fract(uv3 + vec2(tx.x * 12.0, 0.0)));
            vec4 tyy = texture2D(uSurf, fract(uv3 + vec2(0.0, tx.y * 12.0)));
            gx += (txx.g - t0.g) * fNear * 0.55;
            gy += (tyy.g - t0.g) * fNear * 0.55;
          }
          float amt = uDetailAmt * smoothstep(150.0, 1200.0, vE) * (1.0 - f * 0.5) * (1.0 - 0.15 * fNear); // 三档叠加总幅收敛 ×0.85
          // v40 阶段2 §6.3：总幅再 ×0.8；极陡坡（斜率>60°量级）衰减细节防砂纸噪声
          float preSlope = clamp(length(n.xz) * 2.2, 0.0, 1.0);
          amt *= 0.8 * mix(1.0, 0.35, smoothstep(0.75, 1.0, preSlope));
          n = normalize(n + vec3(-gx, 0.0, -gy) * amt * 1.0); // V53：细节法线增益再降到 1.0，进一步抑竖向噪点、保留高程结构
        }
        // v33 任务2：china-hi 高精度底图（dist<40 淡入）——法线与色带高程改用 740m 网格
        if (uHiMix > 0.004) {
          vec2 uvH = vec2((vLL.x - 73.2) / 62.0, (54.0 - vLL.y) / 36.5);
          if (uvH.x >= 0.0 && uvH.x <= 1.0 && uvH.y >= 0.0 && uvH.y <= 1.0) {
            vec4 h0 = texture2D(uHi, uvH);
            if (h0.a > 0.5) {
              // v34：差分步长用归一化 UV；v40 阶段1：移动端 800×600 半分辨率 → 步长与 NK 由 uniform 提供
              vec4 hx = texture2D(uHi, uvH + vec2(uHiTx.x, 0.0));
              vec4 hy = texture2D(uHi, uvH + vec2(0.0, uHiTx.y));
              vec3 nH = normalize(vec3(-(hx.r - h0.r) * uHiNK.x, 1.0, -(hy.r - h0.r) * uHiNK.y));
              // v34：按屏幕 texel 密度门控——hi 纹素(0.0388°)不足 ~1px 的远处（近地平线拉伸带）
              // 用 hi 上色会与粗几何错位成针状条纹；近中景全量生效
              float gH = ${hasDeriv ? "1.0 - smoothstep(0.030, 0.090, fwidth(vLL.x))" : "1.0"};
              eH = mix(eH, h0.r * 8160.0 - 500.0, uHiMix * gH);
              n = normalize(mix(n, nH, uHiMix * uHiNOn * gH)); // v34 调试：uHiNOn=0 只关 hi 法线
            }
          }
        }
        eHG = eH; // v41：调色门控取最终高程（含 hi 混合）
        float slope = clamp(length(n.xz) * 2.2, 0.0, 1.0);
        sHG = slope; // v41：供 §4 高原lift/陡坡压暗门控
        // v40 阶段2 §6.1：薄荷低地 → 米色高原 → 棕黄；坡度铜锈；高平处雪线；强西北光
        // V25.1：低地沿实际高程从草绿过渡到暖色丘陵，保留原高原配色。
        float low = clamp(eH / 900.0, 0.0, 1.0);
        vec3 base = mix(vec3(0.805, 0.875, 0.71), vec3(0.915, 0.90, 0.755), low);
        base = mix(base, vec3(0.82, 0.91, 0.80), smoothstep(900.0, 2100.0, eH));
        base = mix(base, vec3(0.88, 0.82, 0.68), smoothstep(600.0, 2800.0, eH));  // 高原米色
        base = mix(base, vec3(0.80, 0.70, 0.54), smoothstep(2800.0, 4600.0, eH));
        // 山地按坡度上铜锈
        float m = smoothstep(0.20, 0.60, slope); // V53：用户档
        vec3 rust = mix(vec3(0.70, 0.40, 0.20), vec3(0.44, 0.23, 0.13), smoothstep(0.42, 0.88, slope)); // V53：用户档棕，避免黑褐斑块
        base = mix(base, rust, m);
        // 雪线：只在很高且较平的地方留白
        float snow = smoothstep(5300.0, 6200.0, eH) * (1.0 - 0.6 * slope);
        base = mix(base, vec3(0.96, 0.95, 0.92), clamp(snow, 0.0, 1.0));
        // 强西北光：暗部压深、亮部允许过 1
        vec3 L = normalize(vec3(-0.60, 0.66, 0.42));
        float d = max(dot(n, L), 0.0);
        float shade = 0.37 + 1.17 * pow(d, 1.38); // V53：按用户折中档（中心裁剪口径 mean≈133），背光有层次又不发黑
        // V25.1：坡面受光时保留岩色，阴坡补少量冷色散射光。
        base += m * (1.0 - snow) * vec3(0.050, 0.051, 0.033);
        shade += 0.20 * (d - 0.66) * smoothstep(0.02, 0.18, slope) * (1.0 - snow) * d;
        c = base * shade + m * (1.0 - d) * vec3(0.009, 0.015, 0.025);
        // v57 画质：高地边缘保留一点环境光，平缓高原增加柔和冷光，避免大面积色带发平
        vec3 viewDir = normalize(uEye - vW);
        float facing = clamp(dot(n, viewDir), 0.0, 1.0);
        float rim = pow(1.0 - facing, 2.0);
        float ambient = 0.95 + 0.04 * rim; // V53：用户折中档环境光
        float plateauGlow = smoothstep(3600.0, 6200.0, eH) * (1.0 - slope) * 0.08;
        c *= ambient + plateauGlow;
        ${contour}
      }
      // v41 §4：统一调色（逐像素、不动色带常量）：①每通道增益 ②高海拔平地 lift（高原）③陡坡压暗（山地）
      c *= uG0;
      float steepG = smoothstep(0.22, 0.66, sHG); // V53：用户档二次压暗门控
      float flatH = smoothstep(1000.0, 2600.0, eHG) * (1.0 - steepG);
      c = mix(c, c * uLift, flatH);
      c *= mix(vec3(1.0), uDark, steepG);
      // V25.4 Q7：按调色后亮度补偿山地暗坡，保留高原平地和明亮岩面。
      float shadowY = dot(c, vec3(0.3333333));
      float shadowFill = steepG
                       * smoothstep(100.0, 800.0, eHG)
                       * (1.0 - smoothstep(0.18, 0.38, shadowY));
      c += shadowFill * vec3(0.021, 0.024, 0.026);
      // v41 §2.2：DEM bbox 外 2.5° 羽化融入海面（在雾前，与外侧海面同管线衔接）
      float dEdge = min(min(vLL.x - uDEMB.x, uDEMB.z - vLL.x), min(vLL.y - uDEMB.y, uDEMB.w - vLL.y));
      float edgeFade = smoothstep(0.0, 3.0, dEdge);
      // V25.2：西北数据边缘用相乘的平滑权重消除直角，东、南沿用原范围。
      float west = vLL.x - uDEMB.x;
      float north = uDEMB.w - vLL.y;
      float nw = 1.0 - smoothstep(8.0, 48.0, west);
      float wx = smoothstep(0.0, 5.0 + 5.0 * smoothstep(26.0, 52.0, vLL.y), west);
      float wy = smoothstep(0.0, 3.0 + 5.0 * nw, north);
      edgeFade = min(edgeFade, wx * wy);
      if (edgeFade <= 0.0) discard;
      c = mix(uSeaG, c, edgeFade);
      float dn = length(vW - uEye);
      float fog = smoothstep(uFog.x, uFog.y, dn);
      c = mix(c, uFogColor, fog * 0.22); // v57 画质：远景轻雾分离层次，避免地形边缘突兀截断
      gl_FragColor = vec4(c, uAlpha); // v25 任务D：补丁交叉淡入用
    }`;
  }
  const LVS = `
    precision mediump float;
    attribute vec3 aPos; uniform mat4 uVP; uniform vec3 uEye;
    varying float vD; void main(){ vD = distance(aPos, uEye); vec4 cp = uVP * vec4(aPos, 1.0);
      if (cp.w <= 0.001) { gl_Position = vec4(3.0, 3.0, 3.0, 1.0); return; } // v40 阶段0：相机背后的线段裁掉，防反向投影成针
      gl_Position = cp; }`;
  const LFS = `
    precision mediump float; varying float vD;
    uniform vec4 uColor; uniform vec2 uFog; uniform vec3 uFogColor;
    void main(){
      float fog = smoothstep(uFog.x, uFog.y, vD);
      gl_FragColor = vec4(mix(uColor.rgb, uFogColor, fog * 0.15), uColor.a * (1.0 - fog * 0.5)); // v40 阶段2：去雾
    }`;
  const SSVS = `
    precision mediump float; attribute vec2 aPos; uniform vec2 uRes;
    void main(){ vec2 n = aPos / uRes * 2.0 - 1.0; gl_Position = vec4(n.x, -n.y, 0.0, 1.0); }`;
  const SSFS = `
    precision mediump float; void main(){ gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); }`;
  /* v30 任务3：掩码直接用补丁自身几何写 stencil（REPLACE 1，colorMask/depth 关）。
     足迹与补丁精确一致：四角直弦会过覆盖露清屏色黑带，边界环扇形在凹投影处仍会溢覆盖。 */
  function setupRegionStencil() {
    const list = [patch]; // 仅完全不透明的当前补丁可挖空底图
    gl.useProgram(prog);
    gl.uniformMatrix4fv(gl.getUniformLocation(prog, "uVP"), false, viewProj);
    const aPos = gl.getAttribLocation(prog, "aPos"), aE = gl.getAttribLocation(prog, "aE");
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.colorMask(false, false, false, false);
    gl.enable(gl.STENCIL_TEST);
    gl.stencilFunc(gl.ALWAYS, 1, 255);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); // 只写当前补丁
    for (const p of list) {
      if (!p) continue;
      gl.bindBuffer(gl.ARRAY_BUFFER, p.buf);
      gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 16, 0);
      gl.enableVertexAttribArray(aE); gl.vertexAttribPointer(aE, 1, gl.FLOAT, false, 16, 12);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.ib);
      gl.drawElements(gl.TRIANGLES, p.n, p.u32 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0);
    }
    gl.colorMask(true, true, true, true);
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
    return true;
  }

  /* v23 任务B：R=高程（双线性升采样到 surfN²）G=脊线残差 → 片元 3 采样同时取双梯度 */
  // V25.2：DEM 网格上估算离岸距离，海深仅用于辅助分色（-500m 截断）。
  function shoreWeights() {
    const a = new Float32Array(elev.length);
    for (let i = 0; i < a.length; i++) a[i] = elev[i] > 0 ? 0 : 16;
    for (const dir of [1, -1]) {
      for (let i = dir > 0 ? 0 : a.length - 1; i >= 0 && i < a.length; i += dir) {
        if (!a[i]) continue;
        const x = i % cols, up = i - dir * cols;
        if (x !== (dir > 0 ? 0 : cols - 1)) a[i] = Math.min(a[i], a[i - dir] + 1);
        if (up < 0 || up >= a.length) continue;
        a[i] = Math.min(a[i], a[up] + 1,
          x ? a[up - 1] + 1.414 : 16, x + 1 < cols ? a[up + 1] + 1.414 : 16);
      }
    }
    for (let i = 0; i < a.length; i++) {
      const d = Math.min(1, a[i] / 16);
      const near = (1 - d) * (1 - d);
      const shallow = Math.max(0, 1 + Math.min(0, elev[i]) / 220);
      a[i] = near * (0.68 * near + 0.32 * shallow);
    }
    return a;
  }
  function buildSurfTex() {
    if (!gl || !demBytes) return;
    const N = detailN || 640;
    surfN = N;
    const shore = shoreWeights();
    const px = new Uint8Array(N * N * 4);
    for (let j = 0; j < N; j++) {
      const fy = j / (N - 1) * (rows - 1);
      const y0 = Math.min(rows - 2, Math.floor(fy)), ty = fy - y0;
      for (let i = 0; i < N; i++) {
        const fx = i / (N - 1) * (cols - 1);
        const x0 = Math.min(cols - 2, Math.floor(fx)), tx = fx - x0;
        const a = demBytes[y0 * cols + x0] * (1 - tx) + demBytes[y0 * cols + x0 + 1] * tx;
        const b = demBytes[(y0 + 1) * cols + x0] * (1 - tx) + demBytes[(y0 + 1) * cols + x0 + 1] * tx;
        const o = (j * N + i) * 4;
        px[o] = Math.round(a * (1 - ty) + b * ty);
        px[o + 1] = detailBytes ? detailBytes[j * N + i] : 128;
        const k = y0 * cols + x0;
        const top = shore[k] * (1 - tx) + shore[k + 1] * tx;
        const bottom = shore[k + cols] * (1 - tx) + shore[k + cols + 1] * tx;
        px[o + 2] = Math.round(255 * (top * (1 - ty) + bottom * ty));
        px[o + 3] = 255;
      }
    }
    surfTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, surfTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /* ── 建网格：全分辨率 / 抽稀；4 邻域中心差分法线 ── */
  function buildMesh() {
    if (!elev) return;
    useU32 = !!gl.getExtension("OES_element_index_uint");
    const step = (useU32 && !MOBILE && !SOFTWARE) ? 1 : 2;
    const GX = Math.floor((cols - 1) / step) + 1;
    const GY = Math.floor((rows - 1) / step) + 1;
    const cells = GX * GY;
    const data = new Float32Array(cells * 4); // v23 任务B：pos3 + elev1（法线改片元逐像素，省 CPU）
    const dLng = (LNG1 - LNG0) / (cols - 1) * step;
    const dLat = (LAT1 - LAT0) / (rows - 1) * step;
    for (let gy = 0; gy < GY; gy++) for (let gx = 0; gx < GX; gx++) {
      const ix = Math.min(gx * step, cols - 1), iy = Math.min(gy * step, rows - 1);
      const e = elev[iy * cols + ix];
      const i = gy * GX + gx;
      const lng = LNG0 + (LNG1 - LNG0) * ix / (cols - 1);
      const lat = LAT1 - (LAT1 - LAT0) * iy / (rows - 1);
      data[i * 4] = (lng - 105) * SX;
      data[i * 4 + 1] = curve(e) * HSCALE;
      if (!(data[i * 4 + 1] >= 0)) { meshNaN++; data[i * 4 + 1] = 0; } // v34 观测
      if (data[i * 4 + 1] > meshMaxY) meshMaxY = data[i * 4 + 1];
      data[i * 4 + 2] = (30 - lat) * SZ;
      data[i * 4 + 3] = e;
    }
    const idx = [];
    for (let gy = 0; gy < GY - 1; gy++) for (let gx = 0; gx < GX - 1; gx++) {
      const a = gy * GX + gx, b = a + 1, c = a + GX, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    terrainBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, terrainBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    terrainIdx = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, terrainIdx);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, useU32 ? new Uint32Array(idx) : new Uint16Array(idx), gl.STATIC_DRAW);
    nIdx = idx.length;
    baseStats = stats("base", data, useU32 ? new Uint32Array(idx) : new Uint16Array(idx), 4); // v35 每层四元组（stride 4：pos3+elev1）
    buildCoast();
    buildRivers();
    buildLakes();
    buildShadeTex();
  }

  /* ── 海岸线：marching squares 0m 等值线 ── */
  function buildCoast() {
    const segs = [];
    const step = MOBILE ? 4 : 2;
    const xOf = i => (LNG0 + (LNG1 - LNG0) * i / (cols - 1) - 105) * SX;
    const zOf = j => (30 - (LAT1 - (LAT1 - LAT0) * j / (rows - 1))) * SZ;
    const edge = (ea, eb, xa, za, xb, zb) => {
      const t = ea / (ea - eb);
      return [xa + (xb - xa) * t, za + (zb - za) * t];
    };
    const CASES = {
      1: [["L", "T"]], 2: [["T", "R"]], 3: [["L", "R"]], 4: [["R", "B"]],
      5: [["L", "T"], ["R", "B"]], 6: [["T", "B"]], 7: [["L", "B"]], 8: [["L", "B"]],
      9: [["T", "B"]], 10: [["T", "R"], ["L", "B"]], 11: [["R", "B"]], 12: [["L", "R"]],
      13: [["T", "R"]], 14: [["L", "T"]]
    };
    for (let j = 0; j + step < rows; j += step) for (let i = 0; i + step < cols; i += step) {
      const e1 = elev[j * cols + i], e2 = elev[j * cols + i + step];
      const e3 = elev[(j + step) * cols + i], e4 = elev[(j + step) * cols + i + step];
      const k = (e1 > 0 ? 1 : 0) | (e2 > 0 ? 2 : 0) | (e4 > 0 ? 4 : 0) | (e3 > 0 ? 8 : 0);
      const cs = CASES[k];
      if (!cs) continue;
      const x1 = xOf(i), x2 = xOf(i + step), z1 = zOf(j), z2 = zOf(j + step);
      const P = {
        T: edge(e1, e2, x1, z1, x2, z1), R: edge(e2, e4, x2, z1, x2, z2),
        B: edge(e3, e4, x1, z2, x2, z2), L: edge(e1, e3, x1, z1, x1, z2)
      };
      for (const [a, b] of cs) segs.push(P[a][0], 0.02, P[a][1], P[b][0], 0.02, P[b][1]);
    }
    coastBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, coastBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(segs), gl.STATIC_DRAW);
    nCoast = segs.length / 3;
  }

  /* ── 水系：自数字化示意坐标（公开地理常识，非标准地图矢量化） ── */
  const MAIN_NAMES = ["长江", "黄河", "珠江", "黑龙江", "松花江", "辽河", "淮河", "雅鲁藏布江", "澜沧江", "怒江", "乌苏里江"];
  const MAIN = [
    [[91, 33.6], [96.5, 32.8], [99, 30], [101, 27.6], [104, 28.8], [106.5, 29.6], [109, 30.8], [112, 30.3], [114.3, 30.6], [117, 30.8], [118.9, 31.8], [120.4, 32], [121.8, 31.6]],
    [[96.5, 35], [100.5, 35.6], [103, 36], [103.6, 37.4], [106.5, 38.6], [109.5, 40.4], [111, 40], [110.5, 37.4], [110.3, 35.4], [112, 34.7], [114, 34.8], [116, 35.4], [118, 36.4], [119, 37.6]],
    [[104.5, 25.6], [106.5, 24.6], [108.5, 23.8], [110, 23.5], [111.5, 23.2], [113.2, 22.8], [113.6, 22.2]],
    [[107.5, 49.2], [113, 49.6], [117, 48.2], [120.5, 47.6], [124, 47.9], [127, 48.4], [130.5, 48.9], [133.5, 48.4]],
    [[126.5, 45.5], [125, 45.8], [124, 46.5], [126, 47.5], [128, 48.5], [130, 48.8], [132, 48.3], [134, 48.4]],
    [[117, 42.9], [120, 43], [122, 42.6], [122.6, 41], [122.2, 40.6]],
    [[113, 33.6], [116, 32.7], [118, 32.8], [119.5, 33.1], [120.2, 33.8]],
    [[82, 31], [86, 30], [90, 29.4], [93, 29.2], [95, 28.6], [95.3, 27.5]],
    [[94, 33], [97, 30], [100, 26], [101, 22], [103, 18], [105, 12.5]],
    [[91, 32.5], [94, 31], [97, 28.5], [98.5, 26], [98.8, 24], [99, 22], [98.5, 18], [97.5, 16]],
    [[133.5, 45.5], [134, 46.5], [134.5, 47.5], [134, 48.4]]
  ];
  const TRIB_NAMES = ["汉水", "渭河", "汾河", "洛河", "岷江", "嘉陵江", "湘江", "赣江", "闽江", "嫩江", "鸭绿江", "图们江",
    "泾河", "洮河", "乌江", "沅江", "资水", "大凌河", "小清河", "沂河"]; // v31 任务4：支流 12→20
  const TRIB = [
    [[106, 33.1], [109, 32.6], [111, 32.4], [112.6, 32], [114.3, 30.6]],
    [[104.5, 35.5], [106.5, 34.8], [108.5, 34.5], [110.3, 34.6], [110.3, 35.4]],
    [[112.5, 39.5], [112, 38.5], [111.5, 37.5], [111, 36.5], [110.4, 35.5]],
    [[109.5, 34.2], [111, 34.5], [112.4, 34.7], [113.5, 34.9]],
    [[103.5, 32.5], [103.8, 31], [104, 29.5], [104.6, 28.8]],
    [[106.5, 34.5], [106, 33], [106, 31.5], [106.5, 30.5], [106.5, 29.6]],
    [[111.5, 25.5], [112, 26.5], [112.5, 27.5], [112.8, 28.5], [112.8, 29.3]],
    [[114.5, 25.5], [115, 26.5], [115.5, 27.5], [115.8, 28.5], [116.3, 29.1]],
    [[117.5, 27.5], [118, 26.8], [118.5, 26.2], [119.3, 26.1]],
    [[124, 48.5], [124.5, 47.5], [125, 46.5], [124, 46.5]],
    [[126, 41.5], [125.5, 40.8], [124.5, 40.2], [124, 39.8]],
    [[128, 42], [129, 42.5], [130, 42.9], [130.5, 42.4]],
    // v31 任务4 新增 8 条支流（自绘示意坐标，汇入干流/海湾）
    [[106.5, 35.5], [107.5, 35.0], [108.5, 34.6], [109.5, 34.5], [110.2, 34.5]],   // 泾河→渭河
    [[102.5, 34.5], [103.0, 35.0], [103.5, 35.8], [103.4, 36.0]],                 // 洮河→黄河
    [[104.5, 27.0], [105.5, 27.3], [106.5, 27.8], [107.5, 28.5], [107.4, 29.7]],   // 乌江→长江
    [[107.5, 27.0], [108.5, 27.8], [109.5, 28.5], [110.5, 29.0], [112.0, 29.0]],   // 沅江→洞庭
    [[110.0, 26.5], [110.8, 27.3], [111.5, 28.0], [112.0, 28.6], [112.3, 29.0]],   // 资水→洞庭
    [[119.5, 41.5], [120.5, 41.3], [121.5, 41.0], [122.0, 40.8]],                 // 大凌河→辽东湾
    [[117.0, 36.6], [118.0, 36.8], [119.0, 37.0], [119.5, 37.2]],                 // 小清河→莱州湾
    [[118.0, 35.5], [118.3, 35.0], [118.5, 34.5], [118.8, 34.0]]                  // 沂河→骆马湖
  ];
  const RIVER_NAMES = MAIN_NAMES.concat(TRIB_NAMES);
  const RIVERS = MAIN.concat(TRIB);
  /* 湖泊：中心+半径（度）自绘示意椭圆，16 边确定性抖动 */
  const LAKES = [
    ["青海湖", 100.2, 36.9, 0.55, 0.35], ["鄱阳湖", 116.3, 29.1, 0.35, 0.5], ["洞庭湖", 112.8, 29.3, 0.45, 0.35],
    ["太湖", 120.2, 31.2, 0.3, 0.3], ["巢湖", 117.4, 31.6, 0.2, 0.15], ["洪泽湖", 118.7, 33.3, 0.3, 0.25],
    ["呼伦湖", 117.4, 48.9, 0.35, 0.25], ["博斯腾湖", 87, 41.9, 0.45, 0.25], ["纳木错", 90.6, 30.7, 0.35, 0.2],
    ["色林错", 89, 31.8, 0.4, 0.25], ["滇池", 102.7, 24.9, 0.15, 0.3], ["洱海", 100.2, 25.8, 0.12, 0.3]
  ];
  function densify(list) {
    const pts = [];
    for (const r of list) for (let i = 0; i < r.length - 1; i++) {
      const a = r[i], b = r[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.15));
      for (let s = 0; s < n; s++) {
        const t0 = s / n, t1 = (s + 1) / n;
        const lng0 = a[0] + (b[0] - a[0]) * t0, lat0 = a[1] + (b[1] - a[1]) * t0;
        const lng1 = a[0] + (b[0] - a[0]) * t1, lat1 = a[1] + (b[1] - a[1]) * t1;
        const y0 = curve(Math.max(elevAt(lng0, lat0), 0)) * HSCALE + 0.02;
        const y1 = curve(Math.max(elevAt(lng1, lat1), 0)) * HSCALE + 0.02;
        pts.push((lng0 - 105) * SX, y0, (30 - lat0) * SZ, (lng1 - 105) * SX, y1, (30 - lat1) * SZ);
      }
    }
    return pts;
  }
  /* v40 阶段1：hydro 解码——v2 增量格式 d=[x0,y0,dx,dy,...]（0.002° 量化），兼容 v1 绝对 p=[[x,y]…] */
  function hydroPts(o) {
    if (o.p) return o.p;
    const d = o.d, p = new Array(d.length / 2);
    let x = d[0], y = d[1];
    p[0] = [x * 0.002, y * 0.002];
    for (let i = 2; i < d.length; i += 2) {
      x += d[i]; y += d[i + 1];
      p[i / 2] = [x * 0.002, y * 0.002];
    }
    return p;
  }
  function buildRivers() {
    // v33 任务3：优先用 hydro.js（Natural Earth 50m 自抽取，105 段/41 主干），旧自绘线兜底
    if (window.HYDRO && window.HYDRO.rivers && buildWideLines()) return;
    const m = densify(MAIN), t = densify(TRIB);
    riverMainBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, riverMainBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m), gl.STATIC_DRAW);
    nMain = m.length / 3;
    riverTribBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, riverTribBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(t), gl.STATIC_DRAW);
    nTrib = t.length / 3;
  }
  /* 屏幕恒定像素宽河线：每个折点段扩成 2 三角形 quad，VS 里按 uPx 偏移 */
  function buildWideLines() {
    try {
      const WVS = `
        precision mediump float;
        attribute vec3 aA; attribute vec3 aB; attribute vec2 aMeta;
        uniform mat4 uVP; uniform vec2 uRes; uniform float uPx;
        varying vec3 vW;
        void main(){
          vec4 ca = uVP*vec4(aA,1.0), cb = uVP*vec4(aB,1.0);
          vec4 c = mix(ca, cb, aMeta.x), d = mix(cb, ca, aMeta.x);
          if (c.w <= 0.001 || d.w <= 0.001){ gl_Position = vec4(3.0,3.0,3.0,1.0); return; }
          vec2 spa = vec2(c.x/c.w*0.5+0.5, 0.5-c.y/c.w*0.5)*uRes;
          vec2 spb = vec2(d.x/d.w*0.5+0.5, 0.5-d.y/d.w*0.5)*uRes;
          vec2 dv = spb-spa; float l = length(dv);
          vec2 nrm = l > 0.0001 ? vec2(-dv.y, dv.x)/l : vec2(0.0,1.0);
          vec2 sp = spa + nrm*(uPx*0.5*aMeta.y); // spa 已来自当前端点 c（v33 修复：原 mix 会把两端点互换拉长成尖刺三角形）
          gl_Position = vec4(sp.x/uRes.x*2.0-1.0, 1.0-sp.y/uRes.y*2.0, 0.5, 1.0);
          vW = mix(aA, aB, aMeta.x);
        }`;
      const WFS = `
        precision mediump float; varying vec3 vW;
        uniform vec4 uColor; uniform vec3 uEye; uniform vec2 uFog; uniform vec3 uFogColor;
        void main(){
          float fog = clamp((distance(vW,uEye)-uFog.x)/(uFog.y-uFog.x), 0.0, 1.0);
          gl_FragColor = vec4(mix(uColor.rgb, uFogColor, fog*0.15), uColor.a*(1.0-fog*0.5)); // v40 阶段2：去雾
        }`;
      wideProg = program(WVS, WFS);
      const mk = (segs) => {
        const arr = new Float32Array(segs.length * 48); // 6 顶点 × 8 float
        let i = 0;
        const put = (s, which, side) => {
          const a = s[0], b = s[1];
          arr[i++] = a[0]; arr[i++] = a[1]; arr[i++] = a[2];
          arr[i++] = b[0]; arr[i++] = b[1]; arr[i++] = b[2];
          arr[i++] = which; arr[i++] = side;
        };
        for (const s of segs) { put(s, 0, -1); put(s, 0, 1); put(s, 1, -1); put(s, 1, -1); put(s, 0, 1); put(s, 1, 1); }
        return arr;
      };
      const groups = [[], [], []]; // v40 阶段1：干流 1.4 / 一级支流 0.9 / 二级 0.6
      for (const rv of window.HYDRO.rivers) {
        const gi = rv.w >= 1.3 ? 0 : rv.w >= 0.8 ? 1 : 2;
        const p = hydroPts(rv);
        for (let k = 0; k < p.length - 1; k++) {
          const a = p[k], b = p[k + 1];
          const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3)); // v33：0.15→0.3°，河曲已平滑
          for (let s = 0; s < n; s++) {
            const t0 = s / n, t1 = (s + 1) / n;
            const lng0 = a[0] + (b[0] - a[0]) * t0, lat0 = a[1] + (b[1] - a[1]) * t0;
            const lng1 = a[0] + (b[0] - a[0]) * t1, lat1 = a[1] + (b[1] - a[1]) * t1;
            groups[gi].push([
              [(lng0 - 105) * SX, curve(Math.max(elevAt(lng0, lat0), 0)) * HSCALE + 0.02, (30 - lat0) * SZ],
              [(lng1 - 105) * SX, curve(Math.max(elevAt(lng1, lat1), 0)) * HSCALE + 0.02, (30 - lat1) * SZ]
            ]);
          }
        }
      }
      const bufOf = (segs) => {
        const b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, mk(segs), gl.STATIC_DRAW);
        return b;
      };
      wideMainBuf = bufOf(groups[0]); nWideMain = groups[0].length * 6;
      wideTribBuf = bufOf(groups[1]); nWideTrib = groups[1].length * 6;
      wideLowBuf = bufOf(groups[2]); nWideLow = groups[2].length * 6;
      return true;
    } catch (e) { console.error("[terrain3d] hydro rivers", e); return false; }
  }
  function buildLakes() {
    // v33 任务3：优先 hydro.js 多边形（NE 50m + 自绘补 洞庭/滇池/洱海）
    if (window.HYDRO && window.HYDRO.lakes && window.HYDRO.lakes.length) {
      const pts = [], edge = [];
      for (const lk of window.HYDRO.lakes) {
        const ring = hydroPts(lk);
        if (!ring || ring.length < 4) continue;
        let cx = 0, cy = 0;
        ring.forEach(q => { cx += q[0]; cy += q[1]; });
        cx /= ring.length; cy /= ring.length;
        const y = curve(Math.max(elevAt(cx, cy), 0)) * HSCALE + 0.015;
        const wx = (cx - 105) * SX, wz = (30 - cy) * SZ;
        for (let k = 0; k < ring.length; k++) {
          const a = ring[k], b = ring[(k + 1) % ring.length];
          pts.push(wx, y, wz, (a[0] - 105) * SX, y, (30 - a[1]) * SZ, (b[0] - 105) * SX, y, (30 - b[1]) * SZ);
        }
      }
      for (const lk of window.HYDRO.lakes) {
        const ring = hydroPts(lk);
        if (!ring || ring.length < 4) continue;
        let cx = 0, cy = 0;
        ring.forEach(q => { cx += q[0]; cy += q[1]; });
        cx /= ring.length; cy /= ring.length;
        const y = curve(Math.max(elevAt(cx, cy), 0)) * HSCALE + 0.02;
        for (let k = 0; k < ring.length; k++) {
          const a = ring[k], b = ring[(k + 1) % ring.length];
          edge.push((a[0] - 105) * SX, y, (30 - a[1]) * SZ, (b[0] - 105) * SX, y, (30 - b[1]) * SZ);
        }
      }
      lakeBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, lakeBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
      nLake = pts.length / 3;
      lakeEdgeBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, lakeEdgeBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(edge), gl.STATIC_DRAW);
      nLakeEdge = edge.length / 3;
      return;
    }
    const pts = [];
    const edge = []; // v31 任务4：湖泊 1px 亮边
    LAKES.forEach(([name, lng, lat, rx, ry], li) => {
      const y = curve(Math.max(elevAt(lng, lat), 0)) * HSCALE + 0.015;
      const cx = (lng - 105) * SX, cz = (30 - lat) * SZ;
      const ring = [];
      for (let k = 0; k < 16; k++) {
        const a = k / 16 * Math.PI * 2;
        const j = 1 + 0.12 * Math.sin(a * 3 + li);
        ring.push([cx + Math.cos(a) * rx * SX * j, cz + Math.sin(a) * ry * SZ * j]);
      }
      for (let k = 0; k < 16; k++) {
        const a = ring[k], b = ring[(k + 1) % 16];
        pts.push(cx, y, cz, a[0], y, a[1], b[0], y, b[1]);
        edge.push(a[0], y + 0.005, a[1], b[0], y + 0.005, b[1]);
      }
    });
    lakeBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, lakeBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
    nLake = pts.length / 3;
    lakeEdgeBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, lakeEdgeBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(edge), gl.STATIC_DRAW);
    nLakeEdge = edge.length / 3;
  }
  /* 填充调制用的明暗纹理（浮雕光照公式） */
  function buildShadeTex() {
    const N = 512;
    const px = new Uint8Array(N * N);
    const dLng = (LNG1 - LNG0) / (N - 1), dLat = (LAT1 - LAT0) / (N - 1);
    const km = 111.0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const lng = LNG0 + dLng * i, lat = LAT1 - dLat * j;
      const hL = elevAt(lng - dLng, lat), hR = elevAt(lng + dLng, lat);
      const hU = elevAt(lng, lat + dLat), hD = elevAt(lng, lat - dLat);
      const dx = (hR - hL) / (2 * dLng * km * 1000);
      const dy = (hU - hD) / (2 * dLat * km * 1000);
      const nx = -dx, ny = 1, nz = -dy;
      const nl = Math.hypot(nx, ny, nz);
      const d = Math.max(0, (nx * -0.55 + ny * 0.62 + nz * 0.56) / nl);
      px[j * N + i] = Math.max(0, Math.min(255, Math.round((0.55 + 0.55 * d) * 255))); // v26：柔光同步
    }
    shadeTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, shadeTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, N, N, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, px);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /* ── v26：瓦片 LOD 金字塔（/tiles/{6,7,8,9,10}/{x}/{y}.png，RGBA：R高程 G残差） ──
     补丁网格按可视 bbox +25% 建；预取按相机中心 ±1.5 屏取本级 + 下一级（滚轮前先垫缓存）；
     6 并发、LRU 48、2s 单次超时；失败指数退避 500/1500/4000ms 重试 3 次，仍失败进 miss 集合。
     v25 的永久 lodFailed 是「近距是 z6 面片」的根因，已移除：少量缺瓦改为粗高程兜底，
     缺瓦比例超阈值才判定补丁不可用（此时 roam3d 由 T.zoomMin 把缩放下限兜到 12）。 */
  const T_STEP = { 6: 0.14, 7: 0.07, 8: 0.035, 9: 0.0175, 10: 0.00875, 11: 0.004375 }, T_SPAN = { 6: 35.84, 7: 17.92, 8: 8.96, 9: 4.48, 10: 2.24, 11: 1.12 };
  const MAXV = 700000;      // 补丁顶点上限：超限缩「区域」，绝不放大 step（不拿清晰度换帧率）
  const MAX_TILES = 48;     // 高端设备上限；低内存设备在 cacheLimit() 中降为 24
  const MISS_RATIO = 0.35;  // 缺瓦比例上限：超过即判补丁不可用，避免把 z6 装成 z9
  const RETRY = [500, 1500, 4000];
  const tileCache = new Map(), tileMiss = new Set(), tileInflight = new Map();
  let tileQueue = [], tileActive = 0, tileLoaded = 0, lodBusyKey = null;
  const JOB_WATCHDOG_MS = 11000; // 单个 build job 最长占用时间，避免 active 永久卡住
  let buildSeq = 0, activeBuildId = 0, activeViewportKey = "";
  let onTileProgress = null;
  function notifyTileProgress() { if (onTileProgress) onTileProgress(); } // v58：后台瓦片完成后唤醒一次按需渲染
  let patch = null, patchPrev = null, lodLevel = 6, lodLog = -1, patchFine = 0;
  // A：按“补丁构建会话”跟踪线性进度（用稳定 key 而非移动 camera.target；回调只更新本会话；done≤need；加载态不回退 1）
  let loadSess = {
    id: 0, key: "", viewportKey: "", need: 0, done: 0,
    built: false, full: false, provisional: false,
    failed: false, failedCount: 0, stage: "base",
    remaining: new Set()
  };
  let loadProgMax = 0, loadProgKey = "", loadProgId = 0;
  let rttEMA = 0; // P0：滚动平均瓦片加载耗时(ms)，高则判定慢网 → 抑制预取
  const tileMs = [];
  const tileTrace = [];
  const lastErr = { code: "", at: 0 }; // P1 诊断：每瓦耗时样本 + 末次错误
  let patchMissingCount = 0; // V16：当前补丁未就绪瓦片数（>0 = 核心阶段，loadpct 封顶 85）
  let retryTimer = 0, patchBlending = false;
  function cancelRecovery() {
    clearTimeout(retryTimer);
    retryTimer = 0;
  }
  const tileKey = (z, x, y) => z + "/" + x + "/" + y;
  const cacheLimit = () => (MOBILE || SOFTWARE || Number(navigator.deviceMemory || 4) <= 2) ? 24 : MAX_TILES;
  function isLiveSession(sess) {
    return !!sess &&
      loadSess === sess &&
      activeBuildId === sess.id &&
      activeViewportKey === sess.viewportKey;
  }
  function noteTile(z, x, y, status, ms) {
    const rec = { key: tileKey(z, x, y), status, ms: Math.max(0, Math.round(ms || 0)) };
    tileTrace.push(rec);
    if (tileTrace.length > 32) tileTrace.shift();
    if (status !== "ok" && status !== "cache" && status !== "skip") {
      lastErr.code = status;
      lastErr.at = performance.now();
    }
  }
  /* v29：各级覆盖清单（tiles/{z}/index.json，与目录同步；扩区域后重新生成）。
     覆盖外不发请求 → 零 404，采样降父级；z6–z9 清单初始化预载（合计约 1.2KB），z10 懒加载。 */
  const covers = {}, coverP = {};
  function coverReady(z) {
    if (coverP[z]) return coverP[z];
    const read = async cache => {
      const r = await fetch("tiles/" + z + "/index.json", { cache, signal: window.AbortSignal?.timeout?.(9000) });
      if (r.status === 404) return [];
      if (!r.ok) throw new Error("index HTTP " + r.status);
      const list = await r.json();
      if (!Array.isArray(list)) throw new Error("invalid tile index");
      return list;
    };
    const apply = list => { covers[z] = new Set(list); notifyTileProgress(); };
    coverP[z] = read("default").then(apply, () => {
      // 先沿用低一级。瞬时错误仅重取一次，成功后即使相机静止也重算 LOD。
      apply([]);
      setTimeout(() => read("reload").then(apply, () => {}), 1500);
    });
    return coverP[z];
  }
  const hasTile = (z, x, y) => !!covers[z] && covers[z].has(x + "/" + y);
  function trimCache() { while (tileCache.size > cacheLimit()) tileCache.delete(tileCache.keys().next().value); }
  /* V53：单次请求超时 2s→9s，且超时不再 img.src=""（不主动取消，避免 GitHub Pages 大量 ERR_ABORTED）；done 标记忽略迟到回调 */
  function fetchOnce(z, x, y) {
    return new Promise((res, rej) => {
      const img = new Image();
      const _t = performance.now(); // P0：测真实网络耗时
      let done = false;
      const to = setTimeout(() => {
        if (done) return;
        done = true;
        noteTile(z, x, y, "timeout", performance.now() - _t);
        rej({ code: "timeout" });
      }, 9000);
      img.onload = () => {
        if (done) return; done = true; clearTimeout(to);
        const ms = performance.now() - _t;
        noteTile(z, x, y, "ok", ms);
        rttEMA = rttEMA ? rttEMA * 0.7 + ms * 0.3 : ms;
        tileMs.push(ms); if (tileMs.length > 60) tileMs.shift();
        try {
          const cv = document.createElement("canvas");
          cv.width = 256; cv.height = 256;
          const cx = cv.getContext("2d");
          cx.drawImage(img, 0, 0);
          res({ bytes: cx.getImageData(0, 0, 256, 256).data });
        } catch (e) {
          noteTile(z, x, y, "decode", ms);
          rej({ code: "decode" });
        }
      };
      img.onerror = () => {
        if (done) return;
        done = true;
        clearTimeout(to);
        noteTile(z, x, y, "404", performance.now() - _t);
        rej({ code: "404" });
      };
      img.src = "tiles/" + z + "/" + x + "/" + y + ".png";
    });
  }
  function attemptOnce(z, x, y, n) {
    return fetchOnce(z, x, y).catch(err => {
      const cap = err.code === "404" ? 1 : RETRY.length - 1;
      if (n >= cap) { tileMiss.add(tileKey(z, x, y)); lastErr.code = err.code; lastErr.at = performance.now(); console.warn("[terrain3d] tile miss", tileKey(z, x, y), err.code); return null; }
      return new Promise(r => setTimeout(r, RETRY[n])).then(() => attemptOnce(z, x, y, n + 1));
    });
  }
  function loadTile(z, x, y) {
    // 清单迟到时同样执行覆盖检查，避免把未确认的边缘格当作 URL 请求。
    if (!covers[z]) return coverReady(z).then(() => loadTile(z, x, y));
    if (covers[z] && !hasTile(z, x, y)) {
      noteTile(z, x, y, "skip", 0);
      return Promise.resolve(null); // v29：覆盖外零请求
    }
    const key = tileKey(z, x, y);
    if (tileCache.has(key)) {
      const v = tileCache.get(key);
      tileCache.delete(key); tileCache.set(key, v); // LRU touch
      noteTile(z, x, y, "cache", 0);
      return Promise.resolve(v);
    }
    if (tileMiss.has(key)) return Promise.resolve(null);
    if (tileInflight.has(key)) return tileInflight.get(key); // 同一瓦片只发一次（补丁与预取共用）
    const p = attemptOnce(z, x, y, 0).then(v => {
      if (v) { tileCache.set(key, v); tileLoaded++; trimCache(); }
      return v;
    });
    tileInflight.set(key, p);
    p.then(
      () => { tileInflight.delete(key); notifyTileProgress(); },
      () => { tileInflight.delete(key); notifyTileProgress(); }
    );
    return p;
  }
  function pump() {
    while (tileActive < 8 && tileQueue.length) { // P0：慢网下提高 need 并发 6→8
      const job = tileQueue.shift();
      tileActive++;
      let closed = false;
      let timer = 0;
      const closeJob = (v, status) => {
        if (closed) return;
        closed = true;
        if (timer) clearTimeout(timer);
        try {
          if (typeof job.finish === "function") {
            job.finish(v, status);
          } else if (status === "ok" || status === "cache") {
            if (typeof job.ok === "function") job.ok(v);
          } else if (typeof job.err === "function") {
            job.err(status);
          }
        } catch (e) {
          console.warn("[terrain3d] tile job callback failed", e);
        } finally {
          tileActive = Math.max(0, tileActive - 1);
          pump();
        }
      };
      timer = setTimeout(() => {
        noteTile(job.z, job.x, job.y, "job-timeout", JOB_WATCHDOG_MS);
        closeJob(null, "job-timeout");
      }, JOB_WATCHDOG_MS);
      Promise.resolve()
        .then(() => loadTile(job.z, job.x, job.y))
        .then(
          v => closeJob(v, v != null ? "ok" :
            (tileMiss.has(tileKey(job.z, job.x, job.y)) ? "failed" : "skip")),
          e => closeJob(null, (e && e.code) || "error")
        );
    }
  }
  /* 屏内 bbox：mul=屏倍数，extra=额外余量 */
  function bboxAt(mul, extra) {
    const asp = W / H, t = Math.tan(FOV / 2); // v40：随 FOV 参数化（原硬编码 0.20=fov0.40 半角）
    const cx = camera.target[0] / SX + 105, cz = 30 - camera.target[2] / SZ;
    const hw = camera.dist * t * asp / SX * mul * extra;
    const hh = camera.dist * t / SZ / Math.max(0.3, Math.sin(camera.pitch)) * mul * extra;
    return [Math.max(60, cx - hw), Math.max(5, cz - hh), Math.min(150, cx + hw), Math.min(55, cz + hh)];
  }
  function visibleBBox() { return bboxAt(1, 1.15); }
  function fetchBBox() { return bboxAt(1.5, 1.0); } // v26 任务3：预取范围 = 相机中心 ±1.5 屏
  /* 区域 → 网格尺寸 + 瓦片清单；顶点超限时收缩区域（step 恒定，绝不降采样） */
  function gridFor(region, z) {
    const span = T_SPAN[z], step = T_STEP[z], capV = useU32 ? MAXV : 60000;
    let r = region.slice();
    for (let guard = 0; guard < 8; guard++) {
      const gw = Math.round((r[2] - r[0]) / step) + 1, gh = Math.round((r[3] - r[1]) / step) + 1;
      if (gw * gh <= capV) {
        const x0 = Math.floor((r[0] - 60) / span), x1 = Math.floor((r[2] - 60) / span);
        const y0 = Math.floor((55 - r[3]) / span), y1 = Math.floor((55 - r[1]) / span);
        if (x0 < 0 || y0 < 0 || x1 < 0 || y1 < 0) return null;
        const need = [];
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) need.push([x, y]);
        if (need.length > 48) return null; // 视野过宽：保持上一级
        return { region: r, need, gw, gh };
      }
      const cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2, k = 0.82;
      r = [cx - (cx - r[0]) * k, cy - (cy - r[1]) * k, cx + (r[2] - cx) * k, cy + (r[3] - cy) * k];
    }
    return null;
  }
  /* 预取：本级 + 下一级，覆盖 ±1.5 屏（只填缓存，不触发重建；节流 900ms） */
  let prefetchT = 0, prefetchSet = new Set(), prefetchCam = "";
  function prefetchNeighbours(z, now) {
    if (LOW_GPU || SOFTWARE) return;
    // V14.3：当前补丁正在构建时绝不预取，保证 need 瓦片独占队列优先级（修复慢网 GH fresh 卡粗图）
    if (lodBusyKey) return;
    if (rttEMA > 2500) return; // P0：高 RTT 慢网 → 暂缓邻域/更高级预取，先保 need 完整
    // F：机位签名变化才重置“已预取”集合；同一机位已预取过的瓦片不再重复入队，避免 LRU 淘汰后的预取风暴/503
    const csig = Math.round(camera.target[0]) + "," + Math.round(camera.target[2]) + "," + Math.round(camera.dist);
    if (csig !== prefetchCam) { prefetchCam = csig; prefetchSet.clear(); }
    if (now - prefetchT < 900) return;
    prefetchT = now;
    const bb = fetchBBox();
    for (let k = 0; k < 2; k++) {
      const zz = Math.min(11, z + k); // v40：预取可上探 z11
      if (zz === z && k === 1) continue;
      const span = T_SPAN[zz];
      const x0 = Math.floor((bb[0] - 60) / span), x1 = Math.floor((bb[2] - 60) / span);
      const y0 = Math.floor((55 - bb[3]) / span), y1 = Math.floor((55 - bb[1]) / span);
      let n = 0;
      for (let y = Math.max(0, y0); y <= y1 && n < 20; y++) for (let x = Math.max(0, x0); x <= x1 && n < 20; x++, n++) {
        if (zz >= 10 && !covers[zz]) { coverReady(zz); continue; } // v40：z10/z11 清单未就绪不预取
        if (covers[zz] && !hasTile(zz, x, y)) continue; // v29：覆盖外不预取
        const key = tileKey(zz, x, y);
        if (tileCache.has(key) || tileMiss.has(key) || prefetchSet.has(key)) continue; // F：同机位已预取去重
        prefetchSet.add(key);
        tileQueue.push({ z: zz, x, y, ok: () => {}, err: () => {} });
      }
    }
    pump();
  }
  function updateLOD(now) {
    if (!ready || !elev) return;
    // v40 阶段3：fov 0.40→0.22 视窗减半 → 分档阈值按覆盖等价 ×2.1 换算（5/6/12/20/40 → 10/13/25/42/84）
    let want = camera.dist < 10 ? 11 : camera.dist < 13 ? 10 : camera.dist < 25 ? 9 : camera.dist < 42 ? 8 : camera.dist < 84 ? 7 : 6;
    if (MOBILE) want = Math.min(want, 8); // v29：移动端最高 z8（提示书口径），省流量
    if (LOW_GPU || SOFTWARE) want = Math.min(want, 7);
    // v29：中心不在本级覆盖内 → 逐级降（z10 清单未就绪时先按 z9），不拿粗高程冒充
    if ((want === 11 || want === 10) && !covers[want]) { coverReady(want); want--; }
    const clng = camera.target[0] / SX + 105, clat = 30 - camera.target[2] / SZ;
    while (want > 6 && covers[want] &&
           !hasTile(want, Math.floor((clng - 60) / T_SPAN[want]), Math.floor((55 - clat) / T_SPAN[want]))) want--;
    lodLevel = want;
    if (want === 6) {
      if (activeViewportKey) {
        cancelRecovery();
        activeViewportKey = "";
        tileQueue = tileQueue.filter(job => !job.buildId);
        loadSess = { id: 0, stage: "base", need: 0, done: 0 };
        patchMissingCount = loadProgMax = 0;
      }
      if (patch && !patch.fadeOut) patch.fadeOut = now;
      lodBusyKey = null;
      return;
    }
    const g = gridFor(bboxAt(want >= 10 ? 1 : 1.5, want >= 10 ? 1.08 : 1.0), want); // v40：z11 沿用 z10 的紧边距
    if (!g) { lodLevel = patch ? patch.z : want - 1; return; } // v40：本级放不下（瓦片超 48）→ 标为实际在用级别，不谎报
    // V14.3：预取不在建补丁前进行（见 reuse 分支），避免慢网下 need 瓦片被挤到队尾
    const key = want + ":" + g.need.map(t => t.join(",")).join(";");
    // 先等待目标级及父级的覆盖清单。完成回调会唤醒渲染。
    if (!covers[want] || !covers[want - 1]) {
      coverReady(want); coverReady(want - 1);
      return;
    }
    // V22：z7 父级优先入队，z8 need 同时并发。
    const needAll = [];
    const parentNeed = [];
    if (want > 6) {
      const parentSeen = new Set();
      g.need.forEach(([x, y]) => {
        const pk = (x >> 1) + "," + (y >> 1);
        if (!parentSeen.has(pk)) {
          parentSeen.add(pk);
          parentNeed.push([x >> 1, y >> 1]);
        }
      });
    }
    const tileDistance = t => {
      const z = t[2] || want;
      const span = T_SPAN[z];
      const dx = (t[0] + 0.5) * span - (clng - 60);
      const dy = (t[1] + 0.5) * span - (55 - clat);
      return dx * dx + dy * dy;
    };
    const ownSorted = g.need.filter(([x, y]) => hasTile(want, x, y)).sort((a, b) => tileDistance(a) - tileDistance(b));
    parentNeed.forEach(([x, y]) => { if (hasTile(want - 1, x, y)) needAll.push([x, y, want - 1]); });
    ownSorted.forEach(([x, y]) => needAll.push([x, y]));
    if (lodBusyKey === key) return;
    if (activeViewportKey === key && loadSess.region) {
      const drift = Math.max(...g.region.map((v, i) => Math.abs(v - loadSess.region[i])));
      if (drift < T_SPAN[want] * 0.2) {
        if (loadSess.full) prefetchNeighbours(want, now);
        // 同视口的失败和迟到回包由本会话处理，不从渲染循环反复重建。
        if (loadSess.full || loadSess.stage === "fallback") return;
      }
    }
    cancelRecovery();
    const buildId = ++buildSeq;
    const viewportKey = key;
    activeBuildId = buildId;
    activeViewportKey = viewportKey;
    // 取消旧 build 尚未入网的队列项，保留无 buildId 的预取项。
    tileQueue = tileQueue.filter(job => !job.buildId || job.buildId === buildId);
    lodBusyKey = key;

    const bytesMap = new Map();
    const sess = loadSess = {
      id: buildId, key, viewportKey, region: g.region, retry: 0, outside: g.need.length - ownSorted.length, need: 0, done: 0,
      built: false, full: false, provisional: false,
      failed: false, failedCount: 0, stage: "queued",
      remaining: new Set()
    };
    const seenKeys = new Set();
    const ownKeys = g.need.map(([x, y]) => tileKey(want, x, y));
    const parentKeys = parentNeed.filter(([x, y]) => hasTile(want - 1, x, y)).map(([x, y]) => tileKey(want - 1, x, y));
    const coreKeys = ownSorted
      .slice(0, Math.min(6, ownSorted.length))
      .map(([x, y]) => tileKey(want, x, y));
    const buildStart = performance.now();
    const coreCount = Math.min(coreKeys.length, 6); // z8 核心瓦片
    let coreBuilt = false;
    let provisionalBuilt = false;
    // V19 并发式 provisional：慢网（首张/首批回包>1.5s 或 rttEMA>700）时，只要已有≥2张（含真实 z7 父级/DEM 降级）就提前建一版 provisional 可用 patch；
    // 但 z8 need 仍按原并发全部在途，full 到齐照常收敛，不因 provisional 延后/削减。快网 rtt 低 → 走 V17 core 路径。
    const isSlow = () => rttEMA > 700 || (performance.now() - buildStart > 1500);
    // interim：核心就绪即建可用 patch，但【不释放 lodBusyKey】（同 key 单飞，杜绝并发新 build 把 stage 锁死）
    // final：全部 settled 才建 full，置 sess.full，并释放 lodBusyKey
    const doBuild = (final, provisional = false, allowCoarseGaps = false) => {
      if (!isLiveSession(sess)) return;
      if (final && sess.remaining.size) return;
      const missingKeys = ownKeys.filter(k => !bytesMap.has(k));
      const gaps = missingKeys.some(k => !bytesMap.has(parentOf(k)));
      // 父级也缺失时，终态直接显示底图，不留旧补丁。
      const built = !(final && gaps) && buildPatch(
        want,
        g.need,
        bytesMap,
        g.region,
        performance.now(),
        key,
        allowCoarseGaps
      );
      patchMissingCount = missingKeys.length;

      if (!final) {
        if (!built) {
          sess.stage = "core";
          return false;
        }
        if (patch) patch.provisional = provisional;
        sess.built = true;
        sess.provisional = provisional;
        sess.stage = provisional ? "provisional" : "core";
        if (provisional) {
          // 父级 provisional 不代表 z8 真细节完成。
          patchFine = 0;
        }
        return true;
      }

      const fineReady = !!built && !missingKeys.length && patchFine >= 0.999;
      sess.built = !!built;
      sess.full = fineReady;
      sess.provisional = false;
      sess.failed = !fineReady;
      sess.stage = fineReady ? "full" : "fallback";
      _diagT = -Infinity;
      if (patch) patch.provisional = false;
      if (!built) {
        if (patchPrev) delPatch(patchPrev);
        if (patch) delPatch(patch);
        patchPrev = patch = null;
        patchFine = 0;
        patchBlending = false;
      }
      if (!fineReady) scheduleRecovery(missingKeys);
      notifyTileProgress();
      // 只有当前 build 完成或明确失败时才释放 busy 锁。
      lodBusyKey = null;
      return fineReady;
    };

    function parentOf(k) {
      const [z, x, y] = k.split("/").map(Number);
      return tileKey(z - 1, x >> 1, y >> 1);
    }
    function scheduleRecovery(missing) {
      const todo = new Set();
      for (const k of missing) {
        for (const id of [k, parentOf(k)]) {
          const [z, x, y] = id.split("/").map(Number);
          if (!bytesMap.has(id) && (!covers[z] || hasTile(z, x, y))) todo.add(id);
        }
      }
      // 清单外不请求。最多两次后台补齐，不重置前台进度、不重新请求已到位瓦片。
      if (!todo.size) return;
      if (sess.retry >= 2) {
        // 看门狗结束队列任务后，底层下载仍可能成功。只接收本会话尚缺的迟到结果。
        const late = [...todo].filter(id => tileInflight.has(id));
        if (late.length) Promise.all(late.map(id => tileInflight.get(id).catch(() => null))).then(values => {
          if (!isLiveSession(sess) || !values.some(Boolean)) return;
          values.forEach((v, i) => { if (v) bytesMap.set(late[i], v); });
          doBuild(true);
        });
        return;
      }
      retryTimer = setTimeout(() => {
        if (!isLiveSession(sess) || sess.full) return;
        sess.retry++;
        let pending = todo.size, changed = false;
        for (const id of todo) {
          const [z, x, y] = id.split("/").map(Number);
          tileMiss.delete(id);
          tileQueue.push({ buildId, z, x, y, finish(v) {
            if (!isLiveSession(sess)) return;
            if (v) { bytesMap.set(id, v); changed = true; }
            if (--pending) return;
            if (changed) doBuild(true);
            else { scheduleRecovery(missing); notifyTileProgress(); }
          } });
        }
        pump();
      }, sess.retry ? 6000 : 2000);
    }

    const readyCount = keys => keys.reduce((n, k) => n + (bytesMap.has(k) ? 1 : 0), 0);
    const parentReadyCount = () => readyCount(parentKeys);
    const parentComplete = () =>
      parentKeys.length > 0 && parentReadyCount() === parentKeys.length;
    const slowParentWindow = () => {
      const elapsed = performance.now() - buildStart;
      const slowRtt = rttEMA > 1400;
      const expired = elapsed > 6500 && parentReadyCount() >= Math.min(2, parentKeys.length);
      return slowRtt || expired;
    };

    const maybeParent = () => {
      if (!isLiveSession(sess) || provisionalBuilt || want !== 8) return;

      const ready = parentReadyCount();
      const ownReady = readyCount(ownKeys);
      const earlyOwn =
        ownReady >= Math.min(2, ownKeys.length) && isSlow();
      if (!slowParentWindow() && !earlyOwn) return;

      const complete = parentComplete();
      if (!complete &&
          ready < Math.min(2, parentKeys.length) &&
          !earlyOwn) return;

      // complete 时完全使用 z7 父级兜底。
      // 超时只有少量父级到位时，允许其余区域回退 DEM，仍明确标记 provisional。
      const built = doBuild(false, true, !complete);
      if (built) {
        provisionalBuilt = true;
        sess.provisional = true;
        sess.stage = "provisional";
      }
    };

    const maybeCore = () => {
      if (coreBuilt || !isLiveSession(sess)) return;
      const ownReady = readyCount(coreKeys);
      const thr = isSlow() ? Math.min(2, coreCount) : coreCount;
      if (ownReady >= thr && sess.remaining.size > 0) {
        // 只有 buildPatch 真正成功后才锁 coreBuilt。
        const built = doBuild(false, false, false);
        if (built) coreBuilt = true;
      }
    };

    const settle = (k, v, status) => {
      // 旧 build 的回调到这里直接作废。
      if (!isLiveSession(sess) || !sess.remaining.has(k)) return;
      sess.remaining.delete(k);
      if (v) bytesMap.set(k, v);
      sess.done = Math.min(sess.need, sess.done + 1);
      if (status !== "ok" && status !== "cache" && status !== "skip") {
        sess.failedCount++;
      }
      if (sess.remaining.size === 0) doBuild(true);
      else {
        maybeParent();
        maybeCore();
      }
    };

    needAll.forEach(t => {
      const zz = t[2] || want, x = t[0], y = t[1];
      const k = tileKey(zz, x, y);
      if (seenKeys.has(k)) return;
      seenKeys.add(k);
      sess.need++;

      if (tileCache.has(k)) {
        bytesMap.set(k, tileCache.get(k));
        sess.done++;
        return;
      }

      // 已确认失败的瓦片是终态，不能再次占用 remaining。
      if (tileMiss.has(k)) {
        sess.done++;
        sess.failedCount++;
        return;
      }

      sess.remaining.add(k);
      tileQueue.push({
        buildId, z: zz, x, y,
        finish: (v, status) => settle(k, v, status)
      });
    });

    pump();
    if (sess.remaining.size === 0) {
      coreBuilt = true;
      doBuild(true); // 快网或全缓存路径直接 full
    } else {
      maybeParent();
      maybeCore();
    }
  }
  /* 细高程/残差采样：跨瓦片自然连续（边缘像素同源），梯度跨邻瓦片取 +1 texel
     v29：本级瓦片缺失时降父级（z10→z9），覆盖区外保持 z9 精度而非粗高程 */
  function makeFineSampler(z, bytesMap) {
    function from(t, sp, st, lng, lat, ch) {
      const x = Math.floor((lng - 60) / sp), y = Math.floor((55 - lat) / sp);
      const fx = (lng - (60 + x * sp)) / st, fy = ((55 - y * sp) - lat) / st;
      const x0 = Math.max(0, Math.min(255, Math.floor(fx))), y0 = Math.max(0, Math.min(255, Math.floor(fy)));
      const x1 = Math.min(255, x0 + 1), y1 = Math.min(255, y0 + 1);
      const tx = Math.max(0, Math.min(1, fx - x0)), ty = Math.max(0, Math.min(1, fy - y0));
      const B = t.bytes;
      const at = (xx, yy) => B[(yy * 256 + xx) * 4 + ch];
      const a = at(x0, y0) * (1 - tx) + at(x1, y0) * tx;
      const b = at(x0, y1) * (1 - tx) + at(x1, y1) * tx;
      return a * (1 - ty) + b * ty;
    }
    return function (lng, lat, ch) {
      const x = Math.floor((lng - 60) / T_SPAN[z]), y = Math.floor((55 - lat) / T_SPAN[z]);
      const t = bytesMap.get(tileKey(z, x, y));
      if (t) return from(t, T_SPAN[z], T_STEP[z], lng, lat, ch);
      if (z > 6) {
        const pt = bytesMap.get(tileKey(z - 1, x >> 1, y >> 1));
        if (pt) return from(pt, T_SPAN[z - 1], T_STEP[z - 1], lng, lat, ch);
      }
      return null;
    };
  }
  function buildPatch(z, need, bytesMap, region, now, key, allowCoarseGaps) {
    const step = T_STEP[z]; // v26：step 恒定，网格超限由 gridFor 缩区域解决
    const gw = Math.round((region[2] - region[0]) / step) + 1;
    const gh = Math.round((region[3] - region[1]) / step) + 1;
    const verts = gw * gh;
    if (verts > (useU32 ? MAXV : 60000) || (verts > 65535 && !useU32)) return false; // gridFor 已收口，双保险
    // v26 任务3：缺瓦过多则宁可不画补丁，也不拿 z6 冒充 z9
    // v29：父级瓦片兜底不计缺；z10 全缺（覆盖区外）直接放弃本级，下一帧降 z9
    let miss = 0, hasOwn = false;
    need.forEach(([x, y]) => {
      if (bytesMap.get(tileKey(z, x, y))) { hasOwn = true; return; }
      if (z > 6 && bytesMap.get(tileKey(z - 1, x >> 1, y >> 1))) return;
      miss++;
    });
    if (z > 6 && !hasOwn && !allowCoarseGaps) {
      console.warn("[terrain3d] level", z, "uncovered here, downgrade");
      return false;
    }
    if (need.length && miss / need.length > MISS_RATIO) {
      if (!allowCoarseGaps) {
        if (patch && !patch.fadeOut) patch.fadeOut = now;
        console.warn("[terrain3d] patch skipped:", miss + "/" + need.length, "tiles missing, level", z);
        return false;
      }
      console.warn("[terrain3d] provisional coarse gaps:", miss + "/" + need.length, "level", z);
    }
    const fine = makeFineSampler(z, bytesMap);
    const data = new Float32Array(verts * 4);
    const surf = new Uint8Array(verts * 4);
    const eArr = new Float32Array(verts);
    let eMin = 1e9, eMaxArr = -1e9, fineV = 0;
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      const lng = region[0] + (region[2] - region[0]) * i / (gw - 1);
      const lat = region[3] - (region[3] - region[1]) * j / (gh - 1);
      const rb = fine(lng, lat, 0), gb = fine(lng, lat, 1);
      // v29：z9 几何残差做 2×2 低通（齿高减半、波长加倍），消近距梳齿；着色仍用原 G
      const gbG = z === 9 ? (gb + fine(lng + step, lat, 1) + fine(lng, lat + step, 1) + fine(lng + step, lat + step, 1)) / 4 : gb;
      let e, res;
      if (rb == null) {
        // v26：缺瓦兜底用粗高程（v25 这里 e=(0)*32-500=-500 → 海面破洞）
        e = elevAt(lng, lat); res = 128;
      } else {
        // v25：R 32m 量化 + G 残差重建 ≈3m 精度，消除 dist8 的量化阶梯（2.8px/阶）
        // v26：G 是 ±400m 逐 texel 高频残差，直接注入顶点高程会被 4.5× 垂直夸张放大成锯齿侧影，
        //      故几何按级别衰减（z7 0.85 / z8 0.55 / z9 0.30）；着色用同一张 G（uDetailAmt 未动），
        //      脊线清晰度全部保留，只把「侧影毛刺」按下去。
        const resW = z >= 10 ? 0.10 : z >= 9 ? 0.15 : z === 8 ? 0.55 : 0.85;
        e = rb * 32 - 500 + (gb == null ? 0 : (gbG - 128) * (400 / 127) * resW);
        res = gb == null ? 128 : gb;
        // v29：patchfine 只统计真·本级瓦片顶点（父级兜底不计），观测不谎报
        if (bytesMap.get(tileKey(z, Math.floor((lng - 60) / T_SPAN[z]), Math.floor((55 - lat) / T_SPAN[z])))) fineV++;
      }
      eArr[j * gw + i] = e;
      if (e < eMin) eMin = e;
      if (e > eMaxArr) eMaxArr = e;
      let y = curve(e) * HSCALE;
      const dEdge = Math.min(i, gw - 1 - i, j, gh - 1 - j);
      // v30 任务3：混粗带加宽（z9 8 格 / z10 16 格 ≈0.14°），消补丁边界「接缝悬崖」；带仍落在屏外余量内
      const blendCells = z >= 10 ? 16 : z >= 9 ? 8 : 4;
      if (dEdge < blendCells) {
        const t = dEdge / blendCells;
        y = curve(elevAt(lng, lat)) * HSCALE * (1 - t) + y * t;
      }
      const o = j * gw + i;
      data[o * 4] = (lng - 105) * SX;
      data[o * 4 + 1] = y;
      if (!(y >= 0)) { patchNaN++; y = 0; data[o * 4 + 1] = 0; } // v34 观测
      else if (y > patchMaxY) patchMaxY = y;
      data[o * 4 + 2] = (30 - lat) * SZ;
      data[o * 4 + 3] = e;
      surf[o * 4 + 1] = res;
      surf[o * 4 + 2] = 0; surf[o * 4 + 3] = 255;
    }
    patchFine = verts ? fineV / verts : 0;
    // v35 修复：补丁 R 改自适应满量程。原 4m/byte 仅覆盖 1020m 落差，高 relief 区（祁连实测 4974m）
    // 58% 单元饱和到 255 → 平台顶 + 硬悬崖 → dist=5 满屏竖直针状面。满量程编码后饱和计数 ≈0。
    const prange = Math.max(64, eMaxArr - eMin);
    let sat255 = 0, sat0 = 0;
    for (let o = 0; o < verts; o++) {
      surf[o * 4] = Math.max(0, Math.min(255, Math.round((eArr[o] - eMin) * 255 / prange)));
      if (surf[o * 4] >= 255) sat255++; else if (surf[o * 4] <= 0) sat0++;
    }
    patchSat = { r255: sat255, r0: sat0, verts: verts, relief: prange };
    // v26：索引直接写 TypedArray（v25 用 JS 数组再转换，z9 时 330 万项、约 26MB 临时对象）
    const u32 = verts > 65535;
    const nTri = (gw - 1) * (gh - 1) * 6;
    const idx = u32 ? new Uint32Array(nTri) : new Uint16Array(nTri);
    let p = 0;
    for (let j = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++) {
      const a = j * gw + i, b = a + 1, c = a + gw, d = c + 1;
      idx[p++] = a; idx[p++] = c; idx[p++] = b; idx[p++] = b; idx[p++] = c; idx[p++] = d;
    }
    patchStats = stats("patch", data, idx, 4); // v35 §4：补丁四元组 + §5.1 索引断言（不改动索引构造）
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gw, gh, 0, gl.RGBA, gl.UNSIGNED_BYTE, surf);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (patchPrev) { delPatch(patchPrev); patchPrev = null; }
    // v30 任务3：旧补丁保留做交叉淡入，淡入窗口不再露基础网格
    if (patch && !patch.fadeOut) patchPrev = patch;
    else if (patch) delPatch(patch);
    patch = { buf, ib, tex, n: idx.length, u32, gw, gh, region, t0: now, fadeOut: 0, z, relief: prange,
              key: key || (z + ":" + need.map(t => t.join(",")).join(";")) };
    notifyTileProgress(); // v58：补丁生成后再唤醒一次，继续评估更高 LOD
    return true;
  }
  function delPatch(p) { gl.deleteBuffer(p.buf); gl.deleteBuffer(p.ib); gl.deleteTexture(p.tex); }
  function drawOne(p, alpha, masked) {
    const u = n => gl.getUniformLocation(prog, n);
    gl.uniform2f(u("uLL0"), p.region[0], p.region[3]);
    gl.uniform2f(u("uLL1"), p.region[2], p.region[1]);
    gl.uniform2f(u("uTexel"), 1 / p.gw, 1 / p.gh);
    // v33 任务1：uNK 物理推导——斜率=Δ高/Δ水平，NK ∝ 每字节米数/纹素米数。
    // 基准 3.6 ↔ (32 m/byte ÷ 12900 m/texel)；补丁 R 重建为 4 m/byte、纹素按级别 970/1940/3890m。
    // 旧值 0.45=3.6×4/32 只换算了每字节米数、漏掉纹素尺寸，补丁法线弱约 13 倍（近距发白真因）。
    const NK_REF = 3.6, NK_BASE_PHYS = 32 / 12900; // eslint 保留：基准标定参考
    const TEXEL_M = { 8: 3885, 9: 1943, 10: 971, 11: 486 }[p.z] || 1943;
    const pNormOff = window.__LAYER && window.__LAYER.pNormal === 0; // v35 patch 子层隔离
    const pDetOff = window.__LAYER && window.__LAYER.pDetail === 0;
    // v35 修复：R 为自适应满量程（1 单位 r = relief/255 米），uNK 按 5.69×relief/texel 标定，
    // 与基准 art 等斜率；旧公式 NK_REF×(4/TEXEL_M)/NK_BASE_PHYS 在 R 饱和时失效（祁连针状根因）
    gl.uniform1f(u("uNK"), pNormOff ? 0 : Math.min(5.2, window.T_DEBUG_NK || (5.69 * (p.relief || 1020) / TEXEL_M))); // V53：上限 6.5→5.2，压竖条纹/针林与过强坡率对比
    gl.uniform1f(u("uDetailAmt"), pDetOff ? 0 : (p.z >= 10 ? 0.35 : p.z >= 9 ? 0.25 : 0.7)); // v29：z9 着色细节再收敛防梳齿条纹
    gl.uniform1f(u("uNearOn"), (window.__LAYER && window.__LAYER.pNear === 0) ? 0 : (MOBILE ? 0 : 1)); // v35 patch 第三档隔离
    gl.uniform1f(u("uAlpha"), alpha);
    gl.uniform1f(u("uHiMix"), 0); // v33：补丁原生更细，不叠加 china-hi
    gl.uniform1f(u("uFine3"), 0); // v40 阶段0：补丁 G 已原生频率，×3 折叠只会出 1px 棋盘针簇
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, p.tex);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    if (masked) { gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.NOTEQUAL, 0, 255); }
    else gl.disable(gl.STENCIL_TEST);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(-4, -4);
    const aPos = gl.getAttribLocation(prog, "aPos"), aE = gl.getAttribLocation(prog, "aE");
    gl.bindBuffer(gl.ARRAY_BUFFER, p.buf);
    gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(aE); gl.vertexAttribPointer(aE, 1, gl.FLOAT, false, 16, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.ib);
    gl.drawElements(gl.TRIANGLES, p.n, p.u32 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.disable(gl.BLEND);
    gl.uniform1f(u("uAlpha"), 1);
  }
  function drawPatch(now, masked) {
    patchBlending = !!patch && !patch.fadeOut && now - patch.t0 < 200;
    if (patchPrev) {
      if (!patch || patch.fadeOut) { delPatch(patchPrev); patchPrev = null; }
      else {
        const k = Math.min(1, (now - patch.t0) / 200);
        if (k >= 1) { delPatch(patchPrev); patchPrev = null; }
        else drawOne(patchPrev, 1 - k, masked); // 淡入期间保留基础网格
      }
    }
    if (!patch) return;
    let alpha;
    if (patch.fadeOut) {
      alpha = 1 - (now - patch.fadeOut) / 200;
      if (alpha <= 0) { delPatch(patch); patch = null; return; }
    } else alpha = Math.max(0, Math.min(1, (now - patch.t0) / 200));
    drawOne(patch, alpha, masked);
  }

  /* ── 矩阵 ── */
  function matMul(a, b) {
    const o = new Float32Array(16);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++)
      o[j * 4 + i] = a[i] * b[j * 4] + a[4 + i] * b[j * 4 + 1] + a[8 + i] * b[j * 4 + 2] + a[12 + i] * b[j * 4 + 3];
    return o;
  }
  function matInvert(m) {
    const o = new Float32Array(16);
    const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3], a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
    const a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11], a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];
    const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10;
    const b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30;
    const b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (!det) return null;
    det = 1 / det;
    o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
    o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
    o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
    o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
    o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
    o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
    o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
    o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
    o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
    o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
    o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
    o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
    o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return o;
  }
  function perspective(fov, asp, n, f) {
    const t = 1 / Math.tan(fov / 2);
    return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
  }
  function lookAt(e, c, u) {
    let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2];
    let zl = Math.hypot(zx, zy, zz); zx /= zl; zy /= zl; zz /= zl;
    let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx;
    let xl = Math.hypot(xx, xy, xz); xx /= xl; xy /= xl; xz /= xl;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
      -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
  }
  function eyePos() {
    const cp = Math.cos(camera.pitch), sp = Math.sin(camera.pitch);
    const e = [camera.target[0] + camera.dist * cp * Math.sin(camera.yaw),
               camera.target[1] + camera.dist * sp,
               camera.target[2] + camera.dist * cp * Math.cos(camera.yaw)];
    // v40 阶段0 §4.1.1：钳 eye（CLEAR=1.2）——原 0.5 不足，相机仍可埋进粗网格导致近平面拉针
    const gE = heightAt(e[0] / SX + 105, 30 - e[2] / SZ) * HSCALE + 1.2;
    if (e[1] < gE) e[1] = gE;
    return e;
  }
  function updateVP() {
    // v34 任务2：每帧钳制 target.y 到地表上方 [gT+0.2, gT+HSCALE]，防相机悬空/入地导致渲染失效
    const gT = heightAt(camera.target[0] / SX + 105, 30 - camera.target[2] / SZ) * HSCALE;
    camera.target[1] = Math.max(gT + 0.2, Math.min(gT + HSCALE, camera.target[1]));
    const near = Math.max(0.35, Math.min(2.0, camera.dist * 0.08)); // v40 阶段0 §4.1.2：近平面随距放大（原 0.06–0.6 太小，粗三角形被近平面裁成针）
    viewProj = matMul(perspective(FOV, W / H, near, Math.max(400, camera.dist * 2.5)), lookAt(eyePos(), camera.target, [0, 1, 0])); // v42：far 随 dist 扩（海 quad 角点 dist220 视距≈478，固定 400 会被裁出矩形边）
  }
  function applyFog(p) {
    if (!gl || !p) return;
    const e = eyePos();
    const u = n => gl.getUniformLocation(p, n);
    gl.uniform3f(u("uEye"), e[0], e[1], e[2]);
    // v21：雾远推 + 绝对下限，dist 30~60 不再吃灰
    gl.uniform2f(u("uFog"), Math.max(260, camera.dist * 4.0), Math.max(900, camera.dist * 12.0)); // v40 阶段2 §6.2：雾推至极远
    if (gl.getUniformLocation(p, "uNear")) gl.uniform1f(u("uNear"), Math.max(0.35, Math.min(2.0, camera.dist * 0.08))); // v40 阶段0 近平面淡出
    gl.uniform3f(u("uFogColor"), FOG_COLOR[0], FOG_COLOR[1], FOG_COLOR[2]);
  }

  /* v33 任务2：china-hi 懒加载（dist<40 首次触发），200ms 淡入淡出 */
  let hiTex = null, hiReady = false, hiLoading = false, hiMix = 0, hiLast = 0, hiFading = false;
  let meshMaxY = 0, meshNaN = 0, patchMaxY = 0, patchNaN = 0; // v34 尖刺观测
  let baseStats = "", patchStats = "", patchSat = null; // v35 §4 诊断（默认不影响渲染）
  function loadHi() {
    if (LOW_GPU || SOFTWARE || hiLoading || hiReady || !gl) return; // V22.4：低端/软件渲染关闭 china-hi
    hiLoading = true;
    const img = new Image();
    img.onload = function () {
      try {
        hiTex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, hiTex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        try { gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); } catch (e) {}
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        hiReady = true;
        stats("hiGeometry", null, null); // dataset.hi 只记录实际显示状态
        console.log("[terrain3d] china-hi ready", img.width + "x" + img.height);
        // 高清纹理可能晚于最后一块瓦片，按当前视距唤醒一次，再由 hiFading 续帧。
        if (lodLevel >= (MOBILE ? 7 : 6)) {
          hiLast = 0;
          notifyTileProgress();
        }
      } catch (e) { console.error("[terrain3d] china-hi upload", e); }
      hiLoading = false;
    };
    img.onerror = function () { console.warn("[terrain3d] china-hi load failed, stay on dem.js"); hiLoading = false; };
    img.src = (MOBILE ? "china-hi-m.png?v=43" : "china-hi.png?v=43");
  }
  function init(cv, onDecodeError) {
    canvas = cv;
    setRenderMode("initializing");
    gl = canvas.getContext("webgl", { antialias: false, alpha: false, stencil: true, preserveDrawingBuffer: false, powerPreference: "high-performance" })
      || canvas.getContext("experimental-webgl", { antialias: false, alpha: false, stencil: true, preserveDrawingBuffer: false });
    if (!gl) {
      setRenderMode("fallback-2d");
      return false;
    }
    try {
      hasDeriv = !!gl.getExtension("OES_standard_derivatives");
      const hp = gl.getShaderPrecisionFormat && gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
      FRAG_PREC = hp && hp.precision > 0 ? "highp" : "mediump"; // v57 画质：支持时提高片元高程与光照计算精度
      const dbg = gl.getExtension("WEBGL_debug_renderer_info");
      if (dbg) SOFTWARE = /swiftshader|software|llvmpipe|basic render/i.test(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL));
      prog = program(VS, fsSource());
      lineProg = program(LVS, LFS);
    /* v42 §4：无限海平面（SEA_SIZE=600 固定尺寸，不随 bbox）+ 独立 shader（不绑 uFogColor）。
       注意 far 平面须随 dist 扩（见 updateVP），否则 dist220 时 quad 对角 478 被远裁出矩形边。 */
    seaProg = program(
      `precision mediump float; attribute vec3 aPos; uniform mat4 uVP; varying vec3 vW;
       void main(){ vW = aPos; gl_Position = uVP * vec4(aPos, 1.0); }`,
      `precision mediump float; varying vec3 vW;
       uniform vec3 uSea; uniform vec3 uEye; uniform float uFar;
       uniform sampler2D uShore;
       uniform vec4 uSeaUV;
       void main(){
         vec2 uv = vW.xz * uSeaUV.xy + uSeaUV.zw;
         vec2 bounds = min(uv, 1.0 - uv) * vec2(90.0, 50.0);
         float coverage = smoothstep(0.0, 3.0, min(bounds.x, bounds.y));
         float shore = texture2D(uShore, uv).b;
         float nearLand = shore * mix(0.50, 1.0, smoothstep(0.0, 0.55, shore)) * coverage;
         vec3 c = uSea + vec3(0.125, 0.108, 0.078) * nearLand;
         float d = distance(vW, uEye);
         c = mix(c, c * 1.06, smoothstep(uFar * 0.5, uFar, d)); // 远处最多提亮 6%
         gl_FragColor = vec4(c, 1.0); }`);
    seaBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, seaBuf);
    const SS = 600, SY = -0.02;
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-SS/2, SY, -SS/2,  SS/2, SY, -SS/2,  SS/2, SY,  SS/2,
                                                     -SS/2, SY, -SS/2,  SS/2, SY,  SS/2,  -SS/2, SY,  SS/2]), gl.STATIC_DRAW);
      scrProg = program(SSVS, SSFS);
    } catch (e) {
      console.warn("[terrain3d] WebGL init failed, using 2D fallback", e);
      gl = null;
      setRenderMode("fallback-2d");
      return false;
    }
    setRenderMode("webgl");
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(FOG_COLOR[0], FOG_COLOR[1], FOG_COLOR[2], 1);
    gl.clearStencil(0);
    (LOW_GPU || SOFTWARE ? [6, 7] : [6, 7, 8, 9]).forEach(coverReady); // v29：覆盖清单预载（928B）；低端只到 z7
    decode(() => { buildMesh(); }, onDecodeError);
    return true;
  }
  function resize(w, h, dpr) {
    W = w; H = h; DPR = dpr;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
  }
  function drawLines(buf, n, color, width) {
    const lp = gl.getAttribLocation(lineProg, "aPos");
    gl.enableVertexAttribArray(lp);
    gl.uniform4f(gl.getUniformLocation(lineProg, "uColor"), color[0], color[1], color[2], color[3]);
    gl.lineWidth(width);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.vertexAttribPointer(lp, 3, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.LINES, 0, n);
  }
  /* v26 任务2：把「补丁到底有没有生效」写成可读字段，比目检可靠
     canvas.dataset.lod   6|7|8|9|10  当前 LOD 级别
     canvas.dataset.patch on|off      补丁是否在画
     canvas.dataset.tiles n           累计已加载瓦片数
     canvas.dataset.patchfine 0..1    补丁里取到真瓦片的顶点占比（1=全细，<1=含粗高程兜底） */
  function reportLOD(useMask) {
    if (!canvas) return;
    const on = !!patch && !patch.fadeOut;
    canvas.dataset.rendermode = renderMode;
    canvas.dataset.perfmode = LOW_GPU ? "low" : (SOFTWARE ? "software" : "full");
    canvas.dataset.maxlod = (LOW_GPU || SOFTWARE) ? "7" : "11";
    canvas.dataset.lod = String(lodLevel);
    canvas.dataset.dpr = String(DPR);
    canvas.dataset.tileCache = tileCache.size + "/" + cacheLimit();
    canvas.dataset.patch = on ? "on" : "off";
    canvas.dataset.tiles = String(tileLoaded);
    canvas.dataset.ready = ready ? "1" : "0"; // v30：首帧竞态观测（0=DEM 仍在异步解码）
    canvas.dataset.patchfine = on ? patchFine.toFixed(2) : "0";
    const stage = loadSess.stage || (loadSess.full ? "full" : (loadSess.provisional ? "provisional" : (patch ? "core" : "base")));
    canvas.dataset.buildid = String(loadSess.id || 0);
    canvas.dataset.viewportkey = String(loadSess.viewportKey || "");
    canvas.dataset.patchstage = stage;
    canvas.dataset.patchoutside = String(loadSess.outside || 0);
    canvas.dataset.patchretry = String(loadSess.retry || 0);
    canvas.dataset.stage = stage;
    canvas.dataset.patchmissing = String(patchMissingCount);
    canvas.dataset.stagedone = String(loadSess.done); canvas.dataset.stageneed = String(loadSess.need); // V19 diag
    canvas.dataset.remaining = String(loadSess.remaining ? loadSess.remaining.size : 0);
    // A：独立线性加载进度——以本补丁会话 need/done 为准，瓦片获取 0→85%，构建后随 patchFine 淡入 85→100%；单调不减；加载态不回退 1
    {
      const s = loadSess;
      const needNow = s.need || 0;
      const doneNow = Math.min(s.done, needNow);
      const tileFrac = needNow ? doneNow / needNow : 0;
      const pfNow = patchFine; // 已构建补丁的淡入完成度 0..1
      let pct;
      if (s.stage === "fallback" || lodLevel <= 6) {
        pct = 100; // 前台结算完成，精细度另看 patchready/patchfine
      } else {
        // 会话 key 变化：仅当上一段已到达 100（完成）时才重置为 0；同一次导航飞行中 LOD 步进保持进度单调不回退
        // 新 build 且上一 build 已经 100% 时才重置显示进度；同 build 内保持单调，新 build 不继承旧会话的 100%。
        if (s.id !== loadProgId) {
          if (!loadProgId || loadProgMax >= 100) loadProgMax = 0;
          loadProgId = s.id;
        }
        let frac;
        if (s.full) frac = (pfNow >= 0.999 || tileFrac >= 1) ? 1 : 0.85 + 0.15 * Math.min(1, Math.max(pfNow, tileFrac)); // full 完成
        else if (s.provisional) frac = tileFrac * 0.60; // V19 并发 provisional（慢网提前可用，封顶60，按 full 集合单调，不延后 full）
        else frac = tileFrac * 0.85; // core/在建：线性封顶 85
        const p = Math.round(frac * 100);
        if (p > loadProgMax) loadProgMax = p;
        pct = loadProgMax;
      }
      canvas.dataset.loadpct = String(pct);
      canvas.dataset.loaddone = String(needNow ? doneNow : 0);
      canvas.dataset.loadneed = String(needNow);
      canvas.dataset.patchready =
        (loadSess.stage === "full" && loadSess.full && pct >= 100) ? "1" : "0";

      updateDiag(pct, needNow);
    }
    canvas.dataset.vmax = meshMaxY.toFixed(2) + "/" + patchMaxY.toFixed(2); // v34：base/patch 顶点最大 y
    canvas.dataset.nanv = meshNaN + "/" + patchNaN;
    canvas.dataset.mask = useMask ? "1" : "0";
    canvas.dataset.pspan = patch ? ((patch.region[2] - patch.region[0]).toFixed(1) + "x" + (patch.region[3] - patch.region[1]).toFixed(1)) : "-";
    if (patchSat) canvas.dataset.psat = "r255:" + patchSat.r255 + "/r0:" + patchSat.r0 + "/relief:" + Math.round(patchSat.relief) + "m"; // v35 饱和观测
    if (lodLevel !== lodLog) {
      lodLog = lodLevel;
      console.log("[lod]", lodLevel, on ? "patch" : "base", tileLoaded + " tiles");
    }
  }
  let _diagEl = null, _diagT = 0, _lastErrShown = 0;
  function updateDiag(pct, need) {
    if (!/[?&]diag=1/.test(location.search)) return;
    const now = performance.now();
    if (_diagEl) { if (now - _diagT < 250) return; } else {
      _diagEl = document.createElement("pre"); _diagEl.id = "terrain-diag";
      _diagEl.setAttribute("style", "position:fixed;left:8px;top:8px;z-index:9999;background:rgba(0,0,0,.82);color:#9fe08a;font:11px/1.4 monospace;padding:8px 10px;border-radius:8px;border:1px solid #355;max-width:280px;white-space:pre-wrap;pointer-events:none");
      document.body.appendChild(_diagEl);
    }
    _diagT = now;
    const ms = tileMs.slice().sort((a, b) => a - b); const pc = q => ms.length ? ms[Math.min(ms.length - 1, Math.floor(q * ms.length))] : 0;
    const hit = tileCache.size; const errAge = lastErr.at ? Math.round((now - lastErr.at) / 1000) + "s前" : "无";
    const recent = tileTrace.slice(-6).map(t => t.key + " " + t.status + " " + t.ms + "ms").join("\n");
    _diagEl.textContent =
      "build " + (loadSess.id || 0) + " | stage " + (loadSess.stage || "base") + "\n" +
      "viewport " + String(loadSess.viewportKey || "").slice(0, 96) + "\n" +
      "remaining " + (loadSess.remaining ? loadSess.remaining.size : 0) +
        " | outside " + (loadSess.outside || 0) + " | failed " + (loadSess.failedCount || 0) + "\n" +
      "tileQueue " + tileQueue.length + " | active " + tileActive + "\n" +
      "need " + need + " done " + (loadSess.done) + " | loadpct " + pct + "%\n" +
      "lod " + lodLevel + " | patchFine " + patchFine.toFixed(2) + " rdy " + canvas.dataset.patchready + "\n" +
      "tilesLoaded " + tileLoaded + " cache " + hit + "/" + cacheLimit() + " miss " + tileMiss.size + "\n" +
      "RTT p50 " + Math.round(pc(0.5)) + "ms p90 " + Math.round(pc(0.9)) + "ms\n" +
      "lastErr " + (lastErr.code || "无") + (lastErr.at ? " (" + errAge + ")" : "") +
      "\nrecent\n" + (recent || "无");
  }
  function render() {
    if (!gl) return;
    updateVP();
    // v40 阶段0 §4.1.4：补丁不可见时渲染层钳 dist≥12（不只靠缩放控件），杜绝 base 粗网格贴地视角
    if ((!patch || patch.fadeOut) && camera.dist < 25) camera.dist = 25; // v40：随 fov 覆盖等价（原 12）
    const now = performance.now();
    updateLOD(now);
    // 仅完全就绪并已淡入的本视口全精度补丁允许挖空底图。
    const useMask = !!window.__LAYER.patch && !!patch && loadSess.full && patch.key === activeViewportKey &&
      !patch.fadeOut && now - patch.t0 >= 200;
    reportLOD(useMask);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    if (!terrainBuf) return;
    if (seaProg && window.__LAYER.sea !== 0) { // 海面先绘制，随后地形覆盖陆地
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.useProgram(seaProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, surfTex);
      gl.uniform1i(gl.getUniformLocation(seaProg, "uShore"), 0);
      gl.uniform4f(gl.getUniformLocation(seaProg, "uSeaUV"), 1 / (90 * SX), 1 / (50 * SZ), 0.5, 0.5);
      gl.uniformMatrix4fv(gl.getUniformLocation(seaProg, "uVP"), false, viewProj);
      gl.uniform3fv(gl.getUniformLocation(seaProg, "uSea"), SEA_ADJ); // 与地形羽化目标同一常量（uSeaG 同源）
      const se = eyePos();
      gl.uniform3f(gl.getUniformLocation(seaProg, "uEye"), se[0], se[1], se[2]);
      gl.uniform1f(gl.getUniformLocation(seaProg, "uFar"), Math.max(400, camera.dist * 2.5));
      const sp = gl.getAttribLocation(seaProg, "aPos");
      gl.enableVertexAttribArray(sp);
      gl.bindBuffer(gl.ARRAY_BUFFER, seaBuf);
      gl.vertexAttribPointer(sp, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.disableVertexAttribArray(sp);
    }
    const masked = useMask && setupRegionStencil();
    gl.useProgram(prog);
    const aPos = gl.getAttribLocation(prog, "aPos"), aE = gl.getAttribLocation(prog, "aE");
    gl.bindBuffer(gl.ARRAY_BUFFER, terrainBuf);
    gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(aE); gl.vertexAttribPointer(aE, 1, gl.FLOAT, false, 16, 12);
    gl.uniformMatrix4fv(gl.getUniformLocation(prog, "uVP"), false, viewProj);
    applyFog(prog);
    const u = n => gl.getUniformLocation(prog, n);
    gl.uniform1f(u("uDetailAmt"), surfTex ? 0.7 : 0); // v24 任务C：区间上限，近距细碎纹理可感知
    gl.uniform2f(u("uTexel"), 1 / (surfN || 640), 1 / (surfN || 640));
    gl.uniform2f(u("uLL0"), LNG0, LAT0);
    gl.uniform2f(u("uLL1"), LNG1, LAT1);
    gl.uniform2f(u("uSXZ"), SX, SZ);
    gl.uniform1f(u("uNK"), 3.6); // v23 任务B：前向差分 1 texel，K=1.8×2 补偿（等效中心差分尺度）
    gl.uniform1f(u("uFarF"), Math.max(0, Math.min(1, (camera.dist - 15) / 25))); // v24 任务C：无 derivatives 兜底
    gl.uniform1f(u("uNearOn"), MOBILE ? 0 : 1); // v32-A2：移动端第三档关闭（省带宽，验收要求）
    gl.uniform1f(u("uFine3"), 1); // v40：base 保留 ×3 细档
    gl.uniform1f(u("uAlpha"), 1);
    gl.uniform3fv(u("uG0"), GRADE.g0); // v41 §4：统一调色（prog 级 uniform，patch 同管线复用）
    gl.uniform3fv(u("uLift"), GRADE.lift);
    gl.uniform3fv(u("uDark"), GRADE.dark);
    gl.uniform3f(u("uSeaG"), SEA_ADJ[0], SEA_ADJ[1], SEA_ADJ[2]);
    gl.uniform4f(u("uDEMB"), LNG0, LAT0, LNG1, LAT1);
    // v33 任务2：china-hi 懒加载 + 200ms 淡入淡出（dist<40 生效；移动端不加载）
    const hiWant = lodLevel >= (MOBILE ? 7 : 6) ? 1 : 0; // V24.0-Q1：桌面总览提前准备高精度纹理，手机保持原加载门槛
    if (hiWant) loadHi();
    const hdt = hiLast ? Math.min(0.2, (now - hiLast) / 1000) : 0.016;
    hiLast = now;
    const hiTarget = hiWant && hiReady ? 1 : 0;
    hiMix = hiMix < hiTarget ? Math.min(hiTarget, hiMix + hdt / 0.2) : Math.max(hiTarget, hiMix - hdt / 0.2);
    hiFading = Math.abs(hiMix - hiTarget) > 0.001; // v33：淡入淡出期间驱动连续帧
    // 按当前绘制帧上报，静止后不再保留上一帧的混合进度。
    canvas.dataset.hi = hiMix > 0.5 ? "on" : (hiReady ? "fade" : "off"); // v33 任务2 观测
    canvas.dataset.himix = hiMix.toFixed(2);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, hiTex || surfTex);
    gl.uniform1i(u("uHi"), 1);
    gl.uniform1f(u("uHiMix"), hiTex && window.__LAYER.hi !== 0 && !window.T_DEBUG_NOHI ? hiMix : 0); // v35 __LAYER.hi
    // V24.0 Q1.2：按实际渲染宽度平滑调节总览高清法线
    // 1500px 以下保持 0.50，2300px 以上收敛至 0.32
    const overviewScale = Math.max(0, Math.min(1,
      (gl.drawingBufferWidth - 1500) / 800));
    const overviewHiNormal = !MOBILE && lodLevel === 6 ? 0.50 - 0.18 * overviewScale : 1.0;
    gl.uniform1f(u("uHiNOn"), window.T_DEBUG_NON ? 0 : overviewHiNormal);
    const hiHalf = !!MOBILE; // v40 阶段1：移动端用 800×600
    gl.uniform2f(u("uHiTx"), hiHalf ? 1 / 800 : 1 / 1600, hiHalf ? 1 / 600 : 1 / 1200);
    gl.uniform2f(u("uHiNK"), hiHalf ? 6.55 : 13.1, hiHalf ? 6.9 : 13.8);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, surfTex);
    gl.uniform1i(u("uSurf"), 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, terrainIdx);
    if (masked) gl.stencilFunc(gl.EQUAL, 0, 255); else gl.disable(gl.STENCIL_TEST);
    if (window.__LAYER.base) gl.drawElements(gl.TRIANGLES, nIdx, useU32 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0); // v35 逐层开关
    if (window.__LAYER.patch) drawPatch(now, masked); // v25 任务D：区域细网格补丁（淡入/淡出）
    if (masked) { gl.disable(gl.STENCIL_TEST); gl.clear(gl.STENCIL_BUFFER_BIT); }
    if (lineProg) {
      gl.useProgram(lineProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(lineProg, "uVP"), false, viewProj);
      applyFog(lineProg);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      if (window.__LAYER.lakes === 0) { /* skip lakes */ } else if (lakeBuf && nLake) { // v31 任务4：深色填充 + 1px 亮边（v35 可关）
        const lp = gl.getAttribLocation(lineProg, "aPos");
        gl.enableVertexAttribArray(lp);
        gl.uniform4f(gl.getUniformLocation(lineProg, "uColor"), 70 / 255, 120 / 255, 125 / 255, 0.78); // v40 §6.4 湖色
        gl.bindBuffer(gl.ARRAY_BUFFER, lakeBuf);
        gl.vertexAttribPointer(lp, 3, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLES, 0, nLake);
        // V25.6 Q9：远景减轻小湖亮边，保留近景岸线和湖面原色。
        const lakeFar = Math.max(0, Math.min(1, (camera.dist - 45) / 39));
        const lakeEdgeAlpha = 0.50 - 0.14 * lakeFar;
        if (lakeEdgeBuf && nLakeEdge) drawLines(lakeEdgeBuf, nLakeEdge, [230 / 255, 245 / 255, 245 / 255, lakeEdgeAlpha], 1); // v40 §6.4 亮边
      }
      if (window.__LAYER.coast && coastBuf && nCoast) drawLines(coastBuf, nCoast, [0.84, 0.92, 0.87, 0.32], 1);
      if (window.__LAYER.rivers && wideProg && nWideMain + nWideTrib + nWideLow > 0) {
        // v33 任务3：屏幕恒定像素宽河线（1.6/1.0 CSS px，与缩放无关）
        gl.useProgram(wideProg);
        gl.uniformMatrix4fv(gl.getUniformLocation(wideProg, "uVP"), false, viewProj);
        gl.uniform2f(gl.getUniformLocation(wideProg, "uRes"), canvas.width, canvas.height);
        const e = eyePos();
        gl.uniform3f(gl.getUniformLocation(wideProg, "uEye"), e[0], e[1], e[2]);
        gl.uniform2f(gl.getUniformLocation(wideProg, "uFog"), Math.max(260, camera.dist * 4.0), Math.max(900, camera.dist * 12.0)); // v40 阶段2：与地形同步去雾
        gl.uniform3f(gl.getUniformLocation(wideProg, "uFogColor"), FOG_COLOR[0], FOG_COLOR[1], FOG_COLOR[2]);
        const drawW = (buf, n, color, cssPx) => {
          if (!buf || !n) return;
          gl.uniform1f(gl.getUniformLocation(wideProg, "uPx"), cssPx * DPR);
          gl.uniform4f(gl.getUniformLocation(wideProg, "uColor"), color[0], color[1], color[2], color[3]);
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          const la = gl.getAttribLocation(wideProg, "aA"), lb = gl.getAttribLocation(wideProg, "aB"), lm = gl.getAttribLocation(wideProg, "aMeta");
          gl.enableVertexAttribArray(la); gl.vertexAttribPointer(la, 3, gl.FLOAT, false, 32, 0);
          gl.enableVertexAttribArray(lb); gl.vertexAttribPointer(lb, 3, gl.FLOAT, false, 32, 12);
          gl.enableVertexAttribArray(lm); gl.vertexAttribPointer(lm, 2, gl.FLOAT, false, 32, 24);
          gl.drawArrays(gl.TRIANGLES, 0, n);
          gl.disableVertexAttribArray(la); gl.disableVertexAttribArray(lb); gl.disableVertexAttribArray(lm);
        };
        const riverAlpha = (dist, near, far) => dist <= 25 ? near : (dist >= 84 ? far : near + (dist - 25) / (84 - 25) * (far - near)); // v43 §3：两档线性，只改 α 不改线宽
        drawW(wideLowBuf, nWideLow, [1, 1, 1, riverAlpha(camera.dist, 0.45, 0.38)], camera.dist < 25 ? 0.8 : 0); // v41 §6：近景 0.8px；远景仍剔除
        drawW(wideTribBuf, nWideTrib, [1, 1, 1, riverAlpha(camera.dist, 0.62, 0.55)], camera.dist < 45 ? (camera.dist < 25 ? 1.1 : 0.9) : 0); // v41 §6：支流 1.1px
        // V25.5 Q8：远景干流由纯白过渡到淡青柔白，保留近景原色、透明度和线宽。
        const riverFar = Math.max(0, Math.min(1, (camera.dist - 45) / 39));
        drawW(wideMainBuf, nWideMain, [1 - 0.080 * riverFar, 1 - 0.045 * riverFar, 1 - 0.025 * riverFar, riverAlpha(camera.dist, 0.75, 0.68)], camera.dist < 25 ? 1.6 : 1.4);
      } else if (window.__LAYER.rivers) {
        if (riverTribBuf && nTrib) drawLines(riverTribBuf, nTrib, [1, 1, 1, 0.55], 1.0); // 旧自绘线兜底
        if (riverMainBuf && nMain) drawLines(riverMainBuf, nMain, [1, 1, 1, 0.72], 1.6);
      }
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
    }
  }
  function project(x, y, z) {
    const m = viewProj;
    const cx = m[0] * x + m[4] * y + m[8] * z + m[12];
    const cy = m[1] * x + m[5] * y + m[9] * z + m[13];
    const cw = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (cw <= 0.001) return null;
    return [(cx / cw * 0.5 + 0.5) * W, (1 - (cy / cw * 0.5 + 0.5)) * H, cw];
  }

  return {
    init, resize, render, project, camera, heightAt, gridMax, landAt, world, updateVP, applyFog,
    decodeMask: () => decode(), elevAt,
    get gl() { return gl; },
    get renderMode() { return renderMode; },
    get lowGpu() { return LOW_GPU; },
    get software() { return SOFTWARE; },
    get viewProj() { return viewProj; },
    get size() { return [W, H]; },
    get ready() { return ready; },
    get lodLevel() { return lodLevel; },
    get patchActive() { return !!patch && !patch.fadeOut; },
    get patchFading() { return !!window.__LAYER.patch && !!patch && (!!patch.fadeOut || patchBlending); },
    /* v26 任务3兜底：补丁未就绪（off 或瓦片 <4）时缩放下限收到 12，不把 z6 网格摊给用户
       v29：就绪时放开到 5（z10 可用视距） */
    get zoomMin() { return (patch && !patch.fadeOut && tileLoaded >= 4) ? 10 : 25; }, // v40：随 fov 覆盖等价（原 5/12）
    FOV, // v40 阶段3：供 roam3d 取景公式同步
    DEFAULT_VIEW, // v43：首屏默认取景
    setGrade, get grade() { return { g0: GRADE.g0.slice(), lift: GRADE.lift.slice(), dark: GRADE.dark, seaAdj: SEA_ADJ.slice() }; }, // v41：运行时标定
    /* v26：滚轮放大前先垫本级 + 下一级瓦片，缩短等待 */
    prefetchAhead() { prefetchT = 0; prefetchNeighbours(Math.min(10, lodLevel), performance.now()); },
    get tileCount() { return tileLoaded; },
    get patchFineRatio() { return patchFine; },
    set onReady(fn) { onReady = fn; if (ready && fn) fn(); }, // 竞态：DEM/细节图在回调赋值前已解码完时立刻执行（否则 SVG 回退层会盖住 3D 地形）
    set onTileProgress(fn) { onTileProgress = fn; },
    program, matMul, matInvert, HSCALE, RIVERS, RIVER_NAMES, LAKES,
    get shadeTex() { return shadeTex; },
    get hiAnimating() { return hiFading; }, // v33：hi 淡入淡出期间需要连续帧
    SX, SZ,
    RANGES: [],
    LNG0, LNG1, LAT0, LAT1
  };
})();
