/* 华夏星河 · roam3d.js v3 — 疆域主角渲染（WebGL1，无第三方库）
   v18：填充改屏幕空间模板奇偶法——多边形投影到屏幕，模板 INVERT 画覆盖区，
   全屏 quad 以 NOTEQUAL 叠半透明色（depthTest 关）→ 与地形起伏无关，绝不透底；
   边界/残影同走屏幕空间投影，1.2px 贴填充边缘不悬空；屏幕空间噪声补质感。
   每朝一色（相邻色相差≥40°）；切换 380ms 旧缩8%淡出/新0.9→1；残影虚线1.8s α0.35；
   镜头 600ms 飞向新包围盒（宋占宽目标 0.22–0.30）；HUD 读 SITE_VERSION；
   DOM 标注：12 山 / 9 河 / 12 城，随镜头缩放显隐、避让实体标记；
   标记点击开抽屉（复用 openDetail）；无 WebGL 时 active=false，app.js 走 SVG 回退。
   v45：平滑地形飞行、扩展区域预设、点击地形查询海拔；
   v44：新增地形预设视角与图层面板；
   v26：缩放下限动态化（T.zoomMin：补丁未就绪兜到 12）；填充 α 随视距 0.45→0.18；
        滚轮/键盘放大前预取本级+下一级瓦片。 */
"use strict";
window.Roam3D = (function () {
  const T = window.Terrain3D;
  let active = false, inited = false, canvas = null;
  let cur = null, prev = null, ghost = null;
  let markers = [], markerBuf = null, markerProg = null;
  let capMarkers = [], capBuf = null; // V54：都城标记单独缓冲，绘制更大更亮
  let relSet = new Set(), relBuf = null, relCount = 0; // V20：关系高亮（仅对已在画布的 marker 画青蓝光环）
  let scrProg = null, fanBuf = null, quadBuf = null, lineBuf = null;
  let fly = null, raf = null, dirty = true;
  let lastDraw = 0, frames = 0, watchdog = null, lastSync = null;
  let watchdogReadyAt = 0, watchdogSawReadyFrame = false, renderErrorRun = 0, autoFallbackUsed = false;
  let hudEl = null, stripEl = null, labelsEl = null, labels = [];
  let chipEl = null; // A：加载状态 chip
  let fanFallback = false; // 无 stencil 时屏幕扇形加色兜底
  const ZOOM_HARD_MIN = 10, ZOOM_MAX = 220; // v40：fov0.22 覆盖等价（原 5/90，×2.1）
  const TERRITORY_FADE_MS = 820; // V52：淡入淡出 720→820，旧层淡出与新层淡入交叠更明显，仍∈600–900ms
  // V51/V52 综合：尊重系统"减少动态效果"——开启时取消飞行/淡入淡出，直接落位
  const REDUCED = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  // 统一焦点年 = 时间窗中点：HUD、疆域、标记、列表共用同一个朝代判定
  function focusYear(s, e) { return Math.round((s + e) / 2); }
  function renderDpr() {
    if (T && (T.lowGpu || T.software)) return 1;
    const coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    const mem = Number(navigator.deviceMemory || 4);
    const cores = Number(navigator.hardwareConcurrency || 4);
    const cap = coarse ? 1.25 : (mem <= 2 || cores <= 2 ? 1 : (mem <= 4 ? 1.5 : 1.75));
    return Math.min(cap, Math.max(1, Number(window.devicePixelRatio || 1)));
  }
  /* v26 任务3兜底：补丁没生效（patch=off 或瓦片不足）时不允许进入 z6 面片可见的视距 */
  function zoomCap() {
    const m = (T && typeof T.zoomMin === "number") ? T.zoomMin : 5;
    return Math.max(ZOOM_HARD_MIN, m);
  }
  // V24.1：近景退色，保留边界线。两层合成覆盖率约 6.5% 至 16.4%。
  function fillAlpha(dist) {
    const t = Math.max(0, Math.min(1, (dist - 34) / 50));
    return 0.055 + 0.085 * t * t * (3 - 2 * t);
  }
  let lastLabelTs = 0;

  function hsl(h, s, l) {
    s /= 100; l /= 100;
    const k = n => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return [f(0), f(8), f(4)];
  }
  function terrOf(name) {
    const exact = TERRITORIES.find(t => t.name === name);
    if (exact) return exact;
    // 武周沿用唐代整体范围作为时代背景示意，不宣称是武周精确边界。
    if (name === "武周") { const t = TERRITORIES.find(x => x.name === "唐"); return t ? { ...t, name: "武周", source: "唐代范围示意，非武周精确疆域" } : null; }
    return null;
  }
  function areaOf(t) {
    let a = 0;
    t.polygons.forEach(p => {
      const pts = p.points;
      for (let i = 0; i < pts.length; i++) {
        const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length];
        a += x1 * y2 - x2 * y1;
      }
    });
    return Math.abs(a) / 2;
  }
  function bboxOf(t) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    t.polygons.forEach(p => p.points.forEach(([lng, lat]) => {
      const w = T.world(lng, lat, 0);
      x0 = Math.min(x0, w[0]); x1 = Math.max(x1, w[0]);
      z0 = Math.min(z0, w[2]); z1 = Math.max(z1, w[2]);
    }));
    return { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, span: Math.max(x1 - x0, z1 - z0), spanX: x1 - x0 };
  }
  /* 几何只存经纬度与配色；屏幕投影每帧计算（填充与地形解耦） */
  function buildGeo(t) {
    const polys = t.polygons.map((p, bi) => {
      const L = t.polygons.length > 1 ? [66, 54, 74][bi % 3] : 66;
      return {
        points: p.points,
        col: hsl(t.hue, 60, L),
        dark: hsl(t.hue, 45, 16),
        line: hsl(t.hue, 60, 74)
      };
    });
    return { polys, t, area: areaOf(t), bbox: bboxOf(t) };
  }
  /* 投影 + 围绕屏幕质心缩放 */
  function projPoly(poly, scale) {
    const pts = [];
    let cx = 0, cy = 0, n = 0;
    poly.points.forEach(([lng, lat]) => {
      const w = T.world(lng, lat);
      const p = T.project(w[0], w[1], w[2]);
      if (p) { pts.push([p[0], p[1]]); cx += p[0]; cy += p[1]; n++; }
    });
    if (!n) return null;
    cx /= n; cy /= n;
    if (scale !== 1) for (const p of pts) { p[0] = cx + (p[0] - cx) * scale; p[1] = cy + (p[1] - cy) * scale; }
    return { pts, cx, cy };
  }

  /* ── 屏幕空间程序 ── */
  const SVS = `
    precision mediump float; // 与 FS 一致：共享 uniform 精度不匹配会 link 失败（V19 黑屏根因）
    attribute vec2 aPos; uniform vec2 uRes;
    void main(){ vec2 n = aPos / uRes * 2.0 - 1.0; gl_Position = vec4(n.x, -n.y, 0.0, 1.0); }`;
  const SFS = `
    precision mediump float; uniform vec4 uColor; uniform float uNoise;
    uniform mat4 uInvVP; uniform sampler2D uShade; uniform float uUseShade;
    uniform vec2 uLL0; uniform vec2 uLL1; uniform vec2 uSXZ; uniform vec2 uBufferSize;
    void main(){
      float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
      vec3 c = uColor.rgb * (1.0 - uNoise * 0.5 + uNoise * n);
      if (uUseShade > 0.5) {
        // 反投影到地面 y=0 → 经纬度 → 采样 DEM 明暗纹理：填充跟着山势有明暗
        vec2 ndc = gl_FragCoord.xy / uBufferSize * 2.0 - 1.0;
        vec4 p0 = uInvVP * vec4(ndc, -1.0, 1.0); p0 /= p0.w;
        vec4 p1 = uInvVP * vec4(ndc, 1.0, 1.0); p1 /= p1.w;
        vec3 dir = p1.xyz - p0.xyz;
        float s = 0.7;
        if (abs(dir.y) > 1e-4) {
          vec3 g = p0.xyz + dir * (-p0.y / dir.y);
          vec2 ll = vec2(g.x / uSXZ.x + 105.0, 30.0 - g.z / uSXZ.y);
          vec2 uv = clamp((ll - uLL0) / (uLL1 - uLL0), 0.0, 1.0); uv.y = 1.0 - uv.y;
          s = texture2D(uShade, uv).r;
        }
        c *= 0.70 + 0.55 * s;
      }
      gl_FragColor = vec4(c, uColor.a);
    }`;
  const PVS = `
    attribute vec3 aPos; attribute vec3 aCol; uniform mat4 uVP; uniform float uSize;
    varying vec3 vCol;
    void main(){ vCol=aCol; vec4 cp=uVP*vec4(aPos,1.0); if(cp.w<=0.001){ gl_Position=vec4(3.0,3.0,3.0,1.0); gl_PointSize=0.0; return; } gl_Position=cp; gl_PointSize=uSize; }`; // v40 阶段0：背后标记剔除
  const PFS = `
    uniform mediump float uHalo;
    precision mediump float; varying vec3 vCol;
    void main(){
      vec2 d = gl_PointCoord - vec2(0.5);
      float r = length(d);
      if (r > 0.5) discard;
      float edge = 1.0 - smoothstep(0.34, 0.5, r);
      if (uHalo > 0.5) {
        // 关联环中心留给原标记，外沿沿用同一羽化。
        gl_FragColor = vec4(vCol, 0.84 * smoothstep(0.16, 0.29, r) * edge);
        return;
      }
      float core = 1.0 - smoothstep(0.08, 0.28, r);
      vec3 c = mix(vCol, vec3(1.0), core * 0.32);
      gl_FragColor = vec4(c, edge * 0.96);
    }`; // v57 画质：标记增加柔和光晕与高光核心

  function scrUniforms(color, alpha, noise, shade) {
    const gl = T.gl;
    gl.useProgram(scrProg);
    gl.uniform2f(gl.getUniformLocation(scrProg, "uRes"), T.size[0], T.size[1]);
    gl.uniform4f(gl.getUniformLocation(scrProg, "uColor"), color[0], color[1], color[2], alpha);
    gl.uniform1f(gl.getUniformLocation(scrProg, "uNoise"), noise || 0);
    gl.uniform1f(gl.getUniformLocation(scrProg, "uUseShade"), shade ? 1 : 0);
    if (shade) {
      gl.uniform2f(gl.getUniformLocation(scrProg, "uBufferSize"), gl.drawingBufferWidth, gl.drawingBufferHeight);
      const inv = T.matInvert(T.viewProj);
      if (inv) gl.uniformMatrix4fv(gl.getUniformLocation(scrProg, "uInvVP"), false, inv);
      gl.uniform2f(gl.getUniformLocation(scrProg, "uLL0"), T.LNG0, T.LAT0);
      gl.uniform2f(gl.getUniformLocation(scrProg, "uLL1"), T.LNG1, T.LAT1);
      gl.uniform2f(gl.getUniformLocation(scrProg, "uSXZ"), T.SX, T.SZ);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, T.shadeTex);
      gl.uniform1i(gl.getUniformLocation(scrProg, "uShade"), 0);
    }
  }
  function bindScr(buf, arr) {
    const gl = T.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.DYNAMIC_DRAW);
    const aPos = gl.getAttribLocation(scrProg, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 8, 0);
  }
  function rebuildQuad() {
    const gl = T.gl;
    const [w, h] = T.size;
    if (!quadBuf) quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, w, 0, 0, h, 0, h, w, 0, w, h]), gl.STATIC_DRAW);
  }
  function drawQuad(color, alpha, noise) {
    const gl = T.gl;
    scrUniforms(color, alpha, noise, true);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    const aPos = gl.getAttribLocation(scrProg, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 8, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
  /* 屏幕空间模板奇偶填充：与地形深度无关 → 绝不透底 */
  function drawFill(g, alpha, scale) {
    const gl = T.gl;
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    if (!fanFallback) gl.enable(gl.STENCIL_TEST);
    g.polys.forEach(poly => {
      const pr = projPoly(poly, scale);
      if (!pr) return;
      const fan = [pr.cx, pr.cy];
      pr.pts.forEach(p => fan.push(p[0], p[1]));
      fan.push(pr.pts[0][0], pr.pts[0][1]);
      if (!fanFallback) {
        gl.clear(gl.STENCIL_BUFFER_BIT);
        gl.colorMask(false, false, false, false);
        gl.stencilFunc(gl.ALWAYS, 0, 255);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT);
        scrUniforms(poly.col, 0, 0, false);
        bindScr(fanBuf || (fanBuf = gl.createBuffer()), fan);
        gl.drawArrays(gl.TRIANGLE_FAN, 0, fan.length / 2);
        gl.colorMask(true, true, true, true);
        gl.stencilFunc(gl.NOTEQUAL, 0, 255);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
        drawQuad(poly.dark, 0.20 * alpha, 0); // 减轻暗色底衬
        drawQuad(poly.col, alpha, 0.05);                // 主色 + 屏幕噪声质感
      } else {
        // 兜底：加色叠加（即使凹形过覆盖也是"叠色"而非"漏底"）
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        scrUniforms(poly.col, alpha, 0.05, true);
        bindScr(fanBuf || (fanBuf = gl.createBuffer()), fan);
        gl.drawArrays(gl.TRIANGLE_FAN, 0, fan.length / 2);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      }
    });
    if (!fanFallback) {
      gl.clear(gl.STENCIL_BUFFER_BIT);
      gl.disable(gl.STENCIL_TEST);
    }
  }
  // V24.2：以 CSS 像素构造闭合描边，羽化宽度取一个实际渲染像素。
  let edgeProg = null, edgeData = new Float32Array(0);
  const edgeVS = `
    attribute vec3 aEdge;
    uniform vec2 uSize;
    varying mediump float vOffset;
    void main() {
      vec2 p = aEdge.xy / uSize * 2.0 - 1.0;
      gl_Position = vec4(p.x, -p.y, 0.0, 1.0);
      vOffset = aEdge.z;
    }`;
  const edgeFS = `
    precision mediump float;
    varying mediump float vOffset;
    uniform vec3 uLine, uDark;
    uniform float uAlpha, uAA;
    void main() {
      float d = abs(vOffset);
      float ink = 1.0 - smoothstep(0.60-uAA, 0.60+uAA, d);
      float rim = 1.0 - smoothstep(1.05-uAA, 1.05+uAA, d);
      float a = ink + (1.0-ink)*rim*0.42;
      gl_FragColor = vec4(mix(uDark, uLine, ink/max(a, 0.001)), a*uAlpha);
    }`;

  function drawEdge(pts, poly, alpha) {
    const gl = T.gl, [w, h] = T.size;
    if (!w || !h || !gl.drawingBufferWidth) return;
    const aa = 0.5 * w / gl.drawingBufferWidth, radius = 1.05 + aa;
    // projPoly 返回临时投影点。去掉重复闭合点，防止零长边。
    let n = 0;
    for (const p of pts) {
      if (!n || Math.hypot(p[0]-pts[n-1][0], p[1]-pts[n-1][1]) > 0.001) pts[n++] = p;
    }
    if (n > 1 && Math.hypot(pts[0][0]-pts[n-1][0], pts[0][1]-pts[n-1][1]) < 0.001) n--;
    if (n < 3) return;
    const count = (n + 1) * 6;
    if (edgeData.length < count) edgeData = new Float32Array(count);
    let dx = pts[0][0]-pts[n-1][0], dy = pts[0][1]-pts[n-1][1];
    let len = Math.hypot(dx, dy), nx = -dy/len, ny = dx/len;
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i+1)%n];
      dx = q[0]-p[0]; dy = q[1]-p[1]; len = Math.hypot(dx, dy);
      const mx = -dy/len, my = dx/len;
      // 相邻边共享接点，限制锐角处的尖刺。
      const k = radius / Math.max(0.5, 1 + nx*mx + ny*my);
      const x = (nx+mx)*k, y = (ny+my)*k, j = i*6;
      edgeData[j] = p[0]+x; edgeData[j+1] = p[1]+y; edgeData[j+2] = radius;
      edgeData[j+3] = p[0]-x; edgeData[j+4] = p[1]-y; edgeData[j+5] = -radius;
      nx = mx; ny = my;
    }
    edgeData.copyWithin(n*6, 0, 6);
    gl.useProgram(edgeProg);
    gl.uniform2f(gl.getUniformLocation(edgeProg, "uSize"), w, h);
    gl.uniform1f(gl.getUniformLocation(edgeProg, "uAA"), aa);
    gl.uniform1f(gl.getUniformLocation(edgeProg, "uAlpha"), alpha);
    gl.uniform3fv(gl.getUniformLocation(edgeProg, "uLine"), poly.line);
    gl.uniform3fv(gl.getUniformLocation(edgeProg, "uDark"), poly.dark);
    gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf || (lineBuf = gl.createBuffer()));
    gl.bufferData(gl.ARRAY_BUFFER, edgeData.subarray(0, count), gl.DYNAMIC_DRAW);
    const a = gl.getAttribLocation(edgeProg, "aEdge");
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 12, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, count/3);
  }

  /* 屏幕空间边界/残影：与填充同投影 → 贴边不悬空 */
  function drawOutline(g, alpha, scale, dash) {
    const gl = T.gl;
    gl.disable(gl.DEPTH_TEST);
    if (dash || !edgeProg) gl.lineWidth(1);
    g.polys.forEach(poly => {
      const pr = projPoly(poly, scale);
      if (!pr) return;
      const pts = pr.pts;
      if (!dash && edgeProg) return drawEdge(pts, poly, alpha);
      const arr = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if (dash) {
          for (let s = 0; s < 4; s += 2) {
            const t0 = s / 4, t1 = (s + 1) / 4;
            arr.push(a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0,
                     a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1);
          }
        } else arr.push(a[0], a[1], b[0], b[1]);
      }
      if (!arr.length) return;
      bindScr(lineBuf || (lineBuf = gl.createBuffer()), arr);
      // v57 画质：先压一层暗边，再叠细亮线，让疆域在浅色高原上保持清晰
      scrUniforms(poly.dark, alpha * 0.42, 0, false);
      gl.drawArrays(gl.LINES, 0, arr.length / 2);
      scrUniforms(poly.line, alpha, 0, false);
      gl.drawArrays(gl.LINES, 0, arr.length / 2);
    });
  }

  /* v22 任务A：到最大放大时的轻提示（v26：LOD 未就绪时给出另一句，不谎报"已到最大"） */
  let toastTimer = null;
  function zoomToast(msg) {
    let t = document.querySelector(".zoom-toast");
    if (!t) {
      t = document.createElement("div");
      t.className = "zoom-toast";
      t.setAttribute("role", "status");
      canvas.parentElement.appendChild(t);
    }
    t.textContent = msg || "已到最大放大";
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 900);
  }
  function zoomTo(raw) {
    const cap = zoomCap();
    if (raw < cap) {
      zoomToast(cap > ZOOM_HARD_MIN ? "细节瓦片加载中…" : "");
      return cap;
    }
    return Math.min(ZOOM_MAX, raw);
  }

  function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  function switchTo(name, now, overrideView) {
    const t = terrOf(name);
    if (!t) return;
    lastLabelTs = -Infinity;
    const g = buildGeo(t);
    if (REDUCED) {
      // 减少动效：不做残影/淡入淡出，新层立即满显
      prev = null; ghost = null;
      cur = { g, t0: now - TERRITORY_FADE_MS, name };
    } else {
      if (cur) {
        ghost = { g: cur.g, t0: now };
        prev = { g: cur.g, t0: now };
      }
      cur = { g, t0: now, name };
    }
    const bb = g.bbox;
    // v40 阶段3：fov 0.40→0.22 视窗减半 → dist 覆盖等价 ×2.1 上调，含中国完整入画+留白
    const halfF = Math.tan((T.FOV || 0.22) / 2);
    const asp = Math.max(0.5, T.size[0] / Math.max(1, T.size[1]));
    let flyTo;
    if (overrideView) {
      flyTo = { target: overrideView.target.slice(), dist: overrideView.dist, yaw: 0 }; // v43 §2：首屏走中国中心默认取景
    } else {
      const baseDist = Math.max(48, Math.min(112, bb.span * 3.36 + 53)); // 原 span*1.6+18 / 26–48 → ×2.1
      const widthCap = bb.spanX / (0.85 * halfF * asp); // 窄 fov 下占宽系数
      flyTo = { target: [bb.cx, 3.0, bb.cz], dist: Math.max(42, Math.min(baseDist, widthCap)), yaw: 0 }; // v41 §3.2：切换归正北
    }
    if (REDUCED) {
      // 减少动效：不做镜头飞行，直接落位（取消上一次动画）
      fly = null;
      T.camera.target = flyTo.target.slice();
      T.camera.dist = flyTo.dist;
      T.camera.yaw = flyTo.yaw || T.camera.yaw;
      if (flyTo.pitch != null) T.camera.pitch = flyTo.pitch;
    } else {
      fly = {
        t0: now,
        from: { target: T.camera.target.slice(), dist: T.camera.dist, yaw: T.camera.yaw },
        to: flyTo
      };
    }
    const d = DYNASTIES.find(x => x.name === name) || (typeof DYNASTY_CATALOG !== "undefined" ? DYNASTY_CATALOG.find(x => x.name === name) : null) || { start: t.start, end: t.end };
    const prevDyn = prev ? DYNASTIES.find(x => x.name === prev.g.t.name) : null;
    let delta = "";
    if (prevDyn) {
      const pa = areaOf(terrOf(prevDyn.name));
      const pc = Math.round((g.area - pa) / pa * 100);
      delta = `　面积 ${pc >= 0 ? "+" : ""}${pc}%`;
    }
    hudEl.innerHTML = `<b>${name}</b>　${fmtYear(d.start)} — ${fmtYear(d.end)}${delta}　<span style="opacity:.6;font-size:12px">${typeof SITE_VERSION !== "undefined" ? SITE_VERSION : "v20"}</span>`;
    hudEl.classList.remove("hidden");
    stripEl.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.name === name));
  }

  function buildStrip() {
    stripEl.innerHTML = "";
    TERRITORIES.forEach(t => {
      const b = document.createElement("button");
      b.dataset.name = t.name;
      b.title = t.name + " " + fmtYear(t.start) + " — " + fmtYear(t.end);
      b.setAttribute("aria-label", b.title);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      t.polygons.forEach(p => p.points.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }));
      const sx = 40 / (x1 - x0 || 1), sy = 26 / (y1 - y0 || 1), s = Math.min(sx, sy);
      const paths = t.polygons.map(p => "M" + p.points.map(([x, y]) => ((x - x0) * s + 2).toFixed(1) + "," + (26 - (y - y0) * s).toFixed(1)).join("L") + "Z").join("");
      const col = hsl(t.hue, 45, 55).map(v => Math.round(v * 255)).join(",");
      b.innerHTML = `<svg viewBox="0 0 44 30" width="44" height="30"><path d="${paths}" fill="rgba(${col},0.35)" stroke="rgb(${col})" stroke-width="1"/></svg><span>${t.name}</span>`;
      b.addEventListener("click", () => {
        const d = DYNASTIES.find(x => x.name === t.name);
        if (typeof setWindow === "function") setWindow(d.start, d.end);
      });
      stripEl.appendChild(b);
    });
  }


  function buildDynastyCatalog() {
    const host = document.getElementById("dynasty-catalog");
    const search = document.getElementById("dynasty-search");
    const count = document.getElementById("dynasty-count");
    if (!host || typeof DYNASTY_CATALOG === "undefined") return;
    const render = () => {
      const q = (search && search.value || "").trim().toLowerCase();
      const rows = DYNASTY_CATALOG.filter(d => !q || [d.name,d.kind,d.capital,d.summary].join(" ").toLowerCase().includes(q));
      host.innerHTML = rows.map(d => `<button type="button" class="dynasty-chip" data-start="${d.start}" data-end="${d.end}" title="${d.name}｜${fmtYear(d.start)}—${fmtYear(d.end)}｜${d.capital}"><b>${d.name}</b><small>${d.kind} · ${fmtYear(d.start)}—${fmtYear(d.end)}</small></button>`).join("");
      if (count) count.textContent = `${rows.length} / ${DYNASTY_CATALOG.length} 个条目`;
      host.querySelectorAll("button").forEach((b,i) => b.addEventListener("click", () => {
        const d = rows[i];
        const s = Math.max(-2070, d.start), e = Math.min(2026, d.end);
        if (typeof setWindow === "function") setWindow(s, Math.max(s+20,e));
        const hud = document.getElementById("roam-hud");
        if (hud) { hud.innerHTML = `<b>${d.name}</b>　${fmtYear(d.start)}—${fmtYear(d.end)}<br><span>${d.capital} · ${d.summary}</span><br><small>目录来源：${d.source}。地图疆域为时代级示意层，不代表该政权精确边界。</small>`; hud.classList.remove("hidden"); }
      }));
    };
    if (search) search.addEventListener("input", render);
    render();
  }

  /* ── V54：都城标记（复用现有 CITIES/地名的已录坐标；匹配不到即不绘制，绝不编造）── */
  const CITY_COORD = { "长安": [108.9, 34.3], "咸阳": [108.7, 34.4], "大兴": [108.9, 34.3], "镐京": [108.7, 34.25],
    "洛阳": [112.4, 34.6], "洛邑": [112.4, 34.6], "东京开封": [114.3, 34.8], "开封": [114.3, 34.8], "临安": [120.2, 30.3],
    "建康": [118.8, 32.0], "建业": [118.8, 32.0], "金陵": [118.8, 32.0], "大都": [116.4, 39.9], "北京": [116.4, 39.9],
    "南京": [118.8, 32.0], "成都": [104.1, 30.7], "番禺": [113.3, 23.1] }; // 平城按用户口径视为“无坐标”，不入表
  // 取朝代 capital 文本里的第一个可定位都城（按 / ／ → （）切分），仅匹配已录坐标
  function capitalOf(dyn) {
    if (!dyn || !dyn.capital) return null;
    const toks = String(dyn.capital).split(/[／/、（）()→\s]+/).filter(Boolean);
    for (const t of toks) { if (CITY_COORD[t]) return { name: t, lng: CITY_COORD[t][0], lat: CITY_COORD[t][1] }; }
    for (const t of toks) { for (const k in CITY_COORD) { if (t.includes(k)) return { name: k, lng: CITY_COORD[k][0], lat: CITY_COORD[k][1] }; } }
    return null;
  }
  // 解析都城字段：去掉（…）/(…)括注 → 按 ／、/、→ 拆分 → 仅留真实都城名（不臆测）
  function capTokens(dyn) {
    if (!dyn || !dyn.capital) return [];
    return String(dyn.capital).replace(/（[^）]*）/g, "").replace(/\([^)]*\)/g, "")
      .split(/[／/、→]+/).map(s => s.trim()).filter(s => s && !/^\d+$/.test(s));
  }
  // 返回该朝代全部可定位都城（含并存/多都），仅用已录坐标；无坐标的另列入 unmatched，不画伪点
  function capitalList(dyn) {
    const toks = capTokens(dyn);
    const out = [], seen = new Set();
    for (const t of toks) {
      let key = CITY_COORD[t] ? t : null;
      if (!key) for (const k in CITY_COORD) { if (t.includes(k)) { key = k; break; } }
      if (key && !seen.has(key)) { const c = CITY_COORD[key]; if (!out.some(o => o.lng === c[0] && o.lat === c[1])) { seen.add(key); out.push({ name: key, lng: c[0], lat: c[1] }); } }
    }
    return out;
  }
  function unmatchedCapitals(dyn) {
    const list = capitalList(dyn);
    return capTokens(dyn).filter(t => !list.some(c => t === c.name || t.includes(c.name) || c.name.includes(t)));
  }
  // V54：右侧人物/事件点击后的镜头聚焦目标与高亮环
  let focus3d = null;
  function focusEntity(id) {
    const e = (typeof BY_ID !== "undefined" && BY_ID[id]) || (typeof ENTITIES !== "undefined" ? ENTITIES.find(x => x.id === id) : null);
    if (!active || !e || e.lat == null || e.lng == null) return;
    const w = T.world(e.lng, e.lat, 0);
    const flyTo = { target: [w[0], Math.max(w[1] + 0.8, 1.0), w[2]], dist: Math.max(zoomCap(), 34), yaw: 0 };
    if (REDUCED) { fly = null; T.camera.target = flyTo.target.slice(); T.camera.dist = flyTo.dist; T.camera.yaw = 0; }
    else fly = { t0: performance.now(), duration: 820, from: { target: T.camera.target.slice(), dist: T.camera.dist, yaw: T.camera.yaw }, to: flyTo };
    focus3d = { id, lng: e.lng, lat: e.lat, name: e.name };
    lastLabelTs = -Infinity; // 缓存命中时，选中后的首帧可能也是唯一一帧。
    ensureFocusRing();
    kick();
  }
  function ensureFocusRing() {
    let r = document.getElementById("focus-ring");
    if (!r) { r = document.createElement("div"); r.id = "focus-ring"; r.className = "focus-ring hidden"; r.setAttribute("aria-hidden", "true"); if (canvas && canvas.parentElement) canvas.parentElement.appendChild(r); }
    r.classList.remove("hidden");
    clearTimeout(ensureFocusRing._t); ensureFocusRing._t = setTimeout(() => { r.classList.add("hidden"); focus3d = null; }, 6000);
  }

  /* ── DOM 标注：12 山 / 9 河 / 12 城 ── */
  const MOUNTAINS = [
    ["喜马拉雅", 86, 28.5], ["昆仑", 84, 36], ["天山", 84, 43], ["秦岭", 108, 33.8],
    ["太行", 114, 38], ["大兴安岭", 121, 49], ["阴山", 109, 41.2], ["祁连", 99, 38.4],
    ["横断", 99, 28.5], ["南岭", 113, 24.9], ["武夷", 117.5, 27.5], ["长白山", 128, 42]
  ];
  const CITIES = [
    ["长安", 108.9, 34.3], ["洛阳", 112.4, 34.6], ["开封", 114.3, 34.8], ["临安", 120.2, 30.3],
    ["金陵", 118.8, 32.0], ["大都", 116.4, 39.9], ["成都", 104.1, 30.7], ["番禺", 113.3, 23.1],
    ["江陵", 112.2, 30.3], ["晋阳", 112.5, 37.9], ["凉州", 102.6, 37.9], ["兴庆", 106.3, 38.5]
  ];
  function buildLabels() {
    if (!labelsEl) return;
    labelsEl.innerHTML = "";
    labels = [];
    const add = (name, lng, lat, kind) => {
      const el = document.createElement("span");
      el.className = "lb-" + kind;
      el.textContent = name;
      labelsEl.appendChild(el);
      labels.push({ el, lng, lat, kind });
    };
    MOUNTAINS.forEach(([n, x, y]) => add(n, x, y, "m"));
    T.RIVERS.forEach((r, i) => {
      const m = r[Math.floor(r.length / 2)];
      add(T.RIVER_NAMES[i], m[0], m[1], "r");
    });
    CITIES.forEach(([n, x, y]) => add(n, x, y, "c"));
  }
  function updateLabels(now) {
    if (!labelsEl || now - lastLabelTs < 100) return;
    lastLabelTs = now;
    const [W, H] = T.size;
    const dist = T.camera.dist;
    const mpts = [];
    markers.forEach(m => {
      const p = T.project(m.x, m.y, m.z);
      if (p) mpts.push(p);
    });
    // v19：标注不压疆域边界——当前朝代投影顶点 14px 内隐藏
    const bpts = [];
    if (cur) cur.g.polys.forEach(poly => poly.points.forEach(([lng, lat]) => {
      const w = T.world(lng, lat);
      const p = T.project(w[0], w[1], w[2]);
      if (p) bpts.push(p);
    }));
    labels.forEach(L => {
      const lim = L.kind === "m" ? 62 : L.kind === "r" ? 48 : 40;
      if (dist > lim) { L.el.style.display = "none"; return; }
      const w = T.world(L.lng, L.lat);
      const p = T.project(w[0], w[1] + 0.06, w[2]);
      if (!p || p[0] < 10 || p[0] > W - 10 || p[1] < 10 || p[1] > H - 10) { L.el.style.display = "none"; return; }
      for (const mp of mpts) {
        if (Math.hypot(mp[0] - p[0], mp[1] - p[1]) < 26) { L.el.style.display = "none"; return; }
      }
      for (const bp of bpts) {
        if (Math.hypot(bp[0] - p[0], bp[1] - p[1]) < 14) { L.el.style.display = "none"; return; }
      }
      L.el.style.display = "block";
      L.el.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,-50%)`;
    });
    // V54：都城名标签（当前朝代都城，跟随镜头）
    let capPoint = null;
    let cl = labelsEl.__capEl;
    if (capMarkers.length) {
      if (!cl) { cl = labelsEl.__capEl = document.createElement("span"); cl.className = "lb-cap";
        cl.addEventListener("click", ev => { ev.stopPropagation(); if (capMarkers[0]) showCapTip(capMarkers[0].name); });
        labelsEl.appendChild(cl); }
      const cm = capMarkers[0]; const p = T.project(cm.x, cm.y, cm.z);
      if (p && p[0] > 10 && p[0] < W - 10 && p[1] > 10 && p[1] < H - 10) {
        capPoint = p;
        cl.style.display = "block"; cl.textContent = "● " + cm.name;
        cl.style.transform = `translate(${p[0].toFixed(1)}px,${(p[1] - 14).toFixed(1)}px) translate(-50%,-50%)`;
      } else cl.style.display = "none";
    } else if (cl) cl.style.display = "none";
    // V54：点击右侧实体后的聚焦高亮环，跟随镜头投影
    const ring = document.getElementById("focus-ring");
    if (ring && focus3d) {
      const w = T.world(focus3d.lng, focus3d.lat); const p = T.project(w[0], w[1] + 0.35, w[2]);
      if (p && p[0] >= 0 && p[0] <= W && p[1] >= 0 && p[1] <= H) {
        // Q35：都城名在光点上方 14px。按现有字号估算相交范围，避免逐帧读取布局。
        const nearCap = capPoint && Math.abs(p[0] - capPoint[0]) < 20 + 6 * (focus3d.name.length + capMarkers[0].name.length)
          && p[1] > capPoint[1] - 36 && p[1] < capPoint[1] + 22;
        let y = p[1];
        if (nearCap) y = capPoint[1] + 38 <= H ? capPoint[1] + 24 : capPoint[1] - 42;
        ring.classList.toggle("near-cap", !!nearCap);
        ring.style.display = "block"; ring.style.left = p[0].toFixed(1) + "px"; ring.style.top = y.toFixed(1) + "px";
        ring.textContent = focus3d.name;
      } else ring.style.display = "none";
    }
  }

  function syncMarkers(events, persons, places, capitals) {
    markers = [];
    const push = (e, col) => {
      const w = T.world(e.lng, e.lat);
      markers.push({ id: e.id, x: w[0], y: w[1] + 0.35, z: w[2], col });
    };
    persons.forEach(p => push(p, [0.83, 0.64, 0.31]));
    events.forEach(e => push(e, [0.78, 0.37, 0.32]));
    (places || []).forEach(p => push(p, [0.27, 0.66, 0.58]));
    const gl = T.gl;
    const data = new Float32Array(markers.length * 6);
    markers.forEach((m, i) => data.set([m.x, m.y, m.z, m.col[0], m.col[1], m.col[2]], i * 6));
    if (!markerBuf) markerBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, markerBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    // V54：都城标记（复用已录坐标，无匹配则不绘制）——支持并存/多都，全部绘制
    capMarkers = [];
    (Array.isArray(capitals) ? capitals : (capitals ? [capitals] : [])).forEach(cp => {
      if (cp && cp.lng != null) {
        const w = T.world(cp.lng, cp.lat);
        capMarkers.push({ id: "cap:" + cp.name, cap: true, name: cp.name, x: w[0], y: w[1] + 0.4, z: w[2], col: [1.0, 0.86, 0.35] });
      }
    });
    if (capMarkers.length) {
      const cd = new Float32Array(capMarkers.length * 6);
      capMarkers.forEach((m, i) => cd.set([m.x, m.y, m.z, m.col[0], m.col[1], m.col[2]], i * 6));
      if (!capBuf) capBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, capBuf);
      gl.bufferData(gl.ARRAY_BUFFER, cd, gl.DYNAMIC_DRAW);
    }
    if (canvas) canvas.dataset.caps = String(capMarkers.length); // E：可核验并存都城数量
  }
  function drawMarkers() {
    if (!markers.length && !capMarkers.length && !relSet.size) return;
    const gl = T.gl;
    gl.useProgram(markerProg);
    // V24.3：以实际渲染比例换算 CSS 标记尺寸，兼容 DPR 封顶和低功耗模式。
    const px = gl.drawingBufferWidth / Math.max(1, T.size[0]);
    const halo = gl.getUniformLocation(markerProg, "uHalo");
    gl.uniformMatrix4fv(gl.getUniformLocation(markerProg, "uVP"), false, T.viewProj);
    const aPos = gl.getAttribLocation(markerProg, "aPos"), aCol = gl.getAttribLocation(markerProg, "aCol");
    // V20：关系光环——仅给当前画布上、且属于本次关系集合的 marker，先铺一层更大青蓝 halo，再画正常小点覆盖，明显不遮挡
    if (relSet.size) {
      const rel = markers.filter(m => relSet.has(m.id));
      relCount = rel.length;
      if (rel.length) {
        const data = new Float32Array(rel.length * 6);
        rel.forEach((m, i) => data.set([m.x, m.y, m.z, 0.32, 0.72, 0.92], i * 6));
        if (!relBuf) relBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, relBuf);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
        gl.uniform1f(halo, 1);
        gl.uniform1f(gl.getUniformLocation(markerProg, "uSize"), 18 * px);
        gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 24, 0);
        gl.enableVertexAttribArray(aCol); gl.vertexAttribPointer(aCol, 3, gl.FLOAT, false, 24, 12);
        gl.drawArrays(gl.POINTS, 0, rel.length);
      }
    } else relCount = 0;
    gl.uniform1f(halo, 0);
    if (canvas) canvas.dataset.relcount = String(relCount);
    if (markers.length) {
      gl.uniform1f(gl.getUniformLocation(markerProg, "uSize"), 8 * px); // v57 画质：提高标记可读性
      gl.bindBuffer(gl.ARRAY_BUFFER, markerBuf);
      gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(aCol); gl.vertexAttribPointer(aCol, 3, gl.FLOAT, false, 24, 12);
      gl.drawArrays(gl.POINTS, 0, markers.length);
    }
    // V54：都城更大更亮 + 聚焦环目标也放大
    if (capMarkers.length) {
      gl.uniform1f(gl.getUniformLocation(markerProg, "uSize"), 17 * px);
      gl.bindBuffer(gl.ARRAY_BUFFER, capBuf);
      gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(aCol); gl.vertexAttribPointer(aCol, 3, gl.FLOAT, false, 24, 12);
      gl.drawArrays(gl.POINTS, 0, capMarkers.length);
    }
  }

  function updateLoadChip() {
    if (!canvas || !canvas.parentElement) return;
    if (!chipEl) { chipEl = document.createElement("div"); chipEl.className = "load-chip"; chipEl.setAttribute("role", "status"); chipEl.setAttribute("aria-live", "polite"); canvas.parentElement.appendChild(chipEl); }
    const d = canvas.dataset;
    if (!d.buildid || d.buildid === "0") {
      chipEl.textContent = d.ready === "1" ? "地形总览 · 选择地形区域查看细节" : "地形准备中…";
      chipEl.classList.remove("done");
    }
    else if (d.patchstage === "full" && d.patchready === "1") {
      chipEl.textContent = "地形细节已就绪";
      chipEl.classList.add("done");
    }
    else if (d.patchstage === "fallback") {
      chipEl.textContent = d.patch === "on" ? "地形已显示 · 局部使用父级地形" : "细节暂不可用 · 已显示基础地形";
      chipEl.classList.add("done");
    }
    else if (d.patchstage === "provisional") {
      chipEl.textContent = "父级地形可用·细化加载中 " + (d.loadpct || 0) + "%";
      chipEl.classList.remove("done");
    }
    else if (d.patchstage === "core") {
      chipEl.textContent = "核心细化加载中 " + (d.loadpct || 0) + "%";
      chipEl.classList.remove("done");
    }
    else { chipEl.textContent = "地形细节载入中 " + (d.loadpct || 0) + "%"; chipEl.classList.remove("done"); }
  }
  function frame(ts) {
    raf = null;
    try {
      if (!active || document.hidden || state.view !== "roam") return;
      // 高程解码完成由 T.onReady 唤醒。所有续帧都在 finally 统一检查。
      if (!T.ready) return;
      const now = ts;
      if (fly) {
        const k = Math.min(1, (now - fly.t0) / (fly.duration || 600));
        const e = ease(k);
        T.camera.target = fly.from.target.map((v, i) => v + (fly.to.target[i] - v) * e);
        T.camera.dist = fly.from.dist + (fly.to.dist - fly.from.dist) * e;
      T.camera.yaw = (fly.from.yaw || 0) + ((fly.to.yaw || 0) - (fly.from.yaw || 0)) * e; // v41 §3.2
      if (fly.to.pitch != null) T.camera.pitch = (fly.from.pitch != null ? fly.from.pitch : T.camera.pitch) + ((fly.to.pitch) - (fly.from.pitch != null ? fly.from.pitch : T.camera.pitch)) * e; // v45.1：预设俯仰角随飞行动画生效
        if (k >= 1) { fly = null; dirty = true; lastLabelTs = -Infinity; }
      }
      // 脏检查：静止场景不重绘（省电/保帧率），交互与过渡期间逐帧渲染
      const anim = fly || ghost || prev || (cur && now - cur.t0 < TERRITORY_FADE_MS) || T.hiAnimating || T.patchFading; // V24.0.1：补丁淡出也需连续帧
      if (anim || dirty) {
        dirty = false;
        T.render();
        const gl = T.gl;
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        if (ghost) {
          const k = (now - ghost.t0) / 1800;
          if (k >= 1) ghost = null;
          else drawOutline(ghost.g, 0.35 * (1 - k), 1, true);
        }
        if (prev) {
          const k = Math.min(1, (now - prev.t0) / TERRITORY_FADE_MS);
          if (k >= 1) prev = null;
          else {
            drawFill(prev.g, fillAlpha(T.camera.dist) * (1 - k), 1 - 0.08 * k);
            drawOutline(prev.g, 0.8 * (1 - k), 1 - 0.08 * k, false);
          }
        }
        if (cur) {
          const k = Math.min(1, (now - cur.t0) / TERRITORY_FADE_MS);
          const e = ease(k);
          drawFill(cur.g, fillAlpha(T.camera.dist) * e, 0.9 + 0.1 * e);
          drawOutline(cur.g, 0.8 * e, 0.9 + 0.1 * e, false);
        }
        // 保留地形深度测试、透明混合及关闭的深度写入，避免光环挡住同位置的标记。
        gl.enable(gl.DEPTH_TEST);
        try { drawMarkers(); }
        finally {
          gl.depthMask(true);
          gl.disable(gl.BLEND);
        }
        updateLabels(now);
        lumaWatch(); // v34 任务2：连续 3 帧全暗 → 复位机位一次
        updateLoadChip(); // A：加载状态 chip
        lastDraw = performance.now();
        frames++;
        watchdogSawReadyFrame = true;
        watchdogReadyAt = 0;
        renderErrorRun = 0;
        if (canvas) {
          canvas.dataset.frames = String(frames); // 可观测：远程判断是否出图
          canvas.dataset.lastErr = "";
        }
      }
    } catch (e) {
      renderErrorRun++;
      console.warn("[roam3d] frame error:", e);
      if (canvas) canvas.dataset.lastErr = String(e && e.message || e); // v21：黑屏定位观测点
      if (renderErrorRun >= 3 && active && !autoFallbackUsed) {
        autoFallbackUsed = true;
        enterFallback("fallback-2d", "render-errors");
      } else if (active) {
        kick();
      }
    } finally {
      if (active && T.ready && raf == null && !document.hidden && state.view === "roam" &&
        (dirty || fly || ghost || prev || (cur && performance.now() - cur.t0 < TERRITORY_FADE_MS) || T.hiAnimating || T.patchFading)) {
        raf = requestAnimationFrame(frame);
      } // V53：静止场景停止 RAF，仅在交互、过渡或高程淡入时继续
    }
  }
  /* v34 任务2：连续 3 帧 4 个采样点全部 ≈ 背景色 → 判定整屏失效，复位到当前朝代默认机位一次 */
  let darkRun = 0, resetCool = 0, lumaAt = 0;
  function lumaWatch() {
    if (!T || !T.gl || !cur) return;
    const now = performance.now();
    if (now - resetCool < 3000 || now - lumaAt < 500) return;
    lumaAt = now;
    const gl = T.gl, px = new Uint8Array(4);
    const sz = T.size, pts = [[0.3, 0.55], [0.5, 0.62], [0.7, 0.55], [0.5, 0.78]];
    let allBg = true;
    for (const [fx, fy] of pts) {
      const x = Math.floor(sz[0] * fx), y = Math.floor(sz[1] * (1 - fy));
      if (x < 0 || y < 0 || x >= sz[0] || y >= sz[1]) { allBg = false; break; }
      gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const bg = Math.abs(px[0] - 20) < 10 && Math.abs(px[1] - 16) < 10 && Math.abs(px[2] - 12) < 10;
      const black = px[0] + px[1] + px[2] < 12;
      if (!bg && !black) { allBg = false; break; }
    }
    darkRun = allBg ? darkRun + 1 : 0;
    if (darkRun >= 3) {
      darkRun = 0; resetCool = now;
      const bb = cur.g.bbox;
      T.camera.target = [bb.cx, 3.2, bb.cz];
      T.camera.dist = Math.max(48, Math.min(112, bb.span * 3.36 + 53)); // v40：与 switchTo 同步
      T.camera.pitch = 1.28;
      console.warn("[roam3d] 3 dark frames detected, camera reset to dynasty default");
      kick();
    }
  }
  function kick() { dirty = true; if (active && T.ready && raf == null) raf = requestAnimationFrame(frame); }
  /* 看门狗：>600ms 未成功绘制则重新拉起渲染循环（修启动竞态黑屏） */
  function startWatchdog() {
    if (watchdog) return;
    watchdog = setInterval(() => {
      const now = performance.now();
      if (!active || state.view !== "roam" || document.hidden) {
        watchdogReadyAt = 0;
        watchdogSawReadyFrame = false;
        return;
      }
      // DEM 解码期间不触发自动降级
      if (!T || !T.ready) {
        watchdogReadyAt = 0;
        return;
      }
      // T.ready 后约 4.5 秒仍没有成功帧，才切换二维层
      if (!watchdogSawReadyFrame) {
        if (!watchdogReadyAt) watchdogReadyAt = now;
        if (now - watchdogReadyAt >= 4500 && !autoFallbackUsed) {
          autoFallbackUsed = true;
          enterFallback("fallback-2d", "no-frame-after-ready");
          return;
        }
        return;
      }
      if ((dirty || fly || ghost || prev || T.hiAnimating || T.patchFading) && now - lastDraw > 600) kick();
    }, 300);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) kick(); });
  }

  /* ── 交互 ── */
  let drag = null, pinch = 0, bound = false;
  function bind() {
    const panel = document.getElementById("terrain-panel");
    if (panel && !panel.dataset.bound) {
      panel.dataset.bound = "1";
      const presets = {
        china: [105, 35, 86, 1.28], beijing: [116.4, 39.9, 39, 1.18],
        tibet: [89.5, 31.5, 48, 1.16], sichuan: [103.5, 30.5, 38, 1.15],
        jiangnan: [120.2, 30.2, 36, 1.16], xian: [108.94, 34.34, 34, 1.17],
        xinjiang: [87.6, 43.8, 50, 1.15], yunnan: [101.5, 25.0, 39, 1.15]
      };
      panel.querySelectorAll("[data-terrain-view]").forEach(btn => btn.addEventListener("click", () => {
        const v = presets[btn.dataset.terrainView]; if (!v || !T || !T.camera) return;
        const w = T.world(v[0], v[1], 0);
        fly = { t0: performance.now(), duration: 1350,
          from: { target: T.camera.target.slice(), dist: T.camera.dist, yaw: T.camera.yaw, pitch: T.camera.pitch },
          to: { target: [w[0], Math.max(w[1] + 1.0, 1.2), w[2]], dist: v[2], yaw: 0, pitch: v[3] } };
        panel.querySelectorAll("[data-terrain-view]").forEach(x => x.classList.toggle("on", x === btn));
        kick();
      }));
      panel.querySelectorAll("[data-layer]").forEach(input => input.addEventListener("change", () => {
        const key = input.dataset.layer;
        window.__LAYER = window.__LAYER || {};
        window.__LAYER[key] = input.checked ? 1 : 0;
        kick();
      }));
    }
    if (bound) return; // v30：reensure 不重复挂监听
    bound = true;
    // 双指只缩放。第二指按下即取消本轮单指拖动，两指松开时都不触发点选。
    const pastTap = e => Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 3;
    const settle = () => { lastLabelTs = -Infinity; kick(); };
    canvas.addEventListener("pointerdown", e => {
      if (e.button !== 0) return;
      if (!e.isPrimary) { drag = null; return; }
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", e => {
      if (!drag || drag.id !== e.pointerId) return;
      // 保留起点，慢拖也按总位移判断。超过阈值后再按相邻事件的增量旋转。
      if (!drag.moved && !pastTap(e)) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved = true;
      T.camera.yaw += dx * 0.005;
      T.camera.pitch = Math.max(0.15, Math.min(1.35, T.camera.pitch + dy * 0.004));
      drag.x = e.clientX; drag.y = e.clientY;
      kick();
    });
    const endDrag = e => {
      if (!drag || drag.id !== e.pointerId) return;
      const { moved } = drag;
      const tap = e.type === "pointerup" && !moved && !pastTap(e);
      drag = null;
      if (tap) pick(e);
      else if (moved) settle();
    };
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(type, endDrag);
    canvas.addEventListener("wheel", e => {
      e.preventDefault();
      if (e.deltaY < 0 && T.prefetchAhead) T.prefetchAhead(); // v26 任务3：放大前先垫本级+下一级瓦片
      T.camera.dist = zoomTo(T.camera.dist * Math.exp(e.deltaY * 0.001));
      kick();
    }, { passive: false });
    const span = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const syncPinch = e => {
      const t = e.targetTouches;
      if (t.length > 1 || e.type === "touchcancel") drag = null;
      if (pinch && t.length < 2) settle();
      pinch = t.length === 2 ? span(t[0], t[1]) : 0;
    };
    for (const type of ["touchstart", "touchend", "touchcancel"]) canvas.addEventListener(type, syncPinch, { passive: true });
    canvas.addEventListener("touchmove", e => {
      const t = e.targetTouches;
      if (t.length !== 2) return;
      const d = span(t[0], t[1]);
      if (pinch && d) { T.camera.dist = zoomTo(T.camera.dist * pinch / d); kick(); }
      pinch = d;
      e.preventDefault();
    }, { passive: false });
    canvas.addEventListener("keydown", e => {
      const k = e.key;
      if (k === "ArrowLeft") { T.camera.yaw -= 0.06; kick(); e.preventDefault(); }
      else if (k === "ArrowRight") { T.camera.yaw += 0.06; kick(); e.preventDefault(); }
      else if (k === "ArrowUp") { T.camera.pitch = Math.min(1.35, T.camera.pitch + 0.05); kick(); e.preventDefault(); }
      else if (k === "ArrowDown") { T.camera.pitch = Math.max(0.15, T.camera.pitch - 0.05); kick(); e.preventDefault(); }
      else if (k === "+" || k === "=") { if (T.prefetchAhead) T.prefetchAhead(); T.camera.dist = zoomTo(T.camera.dist * 0.9); kick(); e.preventDefault(); }
      else if (k === "-") { T.camera.dist = zoomTo(T.camera.dist * 1.1); kick(); e.preventDefault(); }
    });
  }
  let capTipTimer = null;
  function showCapTip(name) {
    const tip = document.getElementById("map-tip");
    if (!tip || !name) return;
    const dynName = (cur && cur.name) || (typeof DYNASTIES !== "undefined" && cur ? cur.name : "");
    const d = typeof DYNASTIES !== "undefined" ? DYNASTIES.find(x => x.name === (cur && cur.name)) : null;
    tip.innerHTML = "<b>都城 · " + name + "</b>" + (d ? "<br>" + d.name + "　" + fmtYear(d.start) + " — " + fmtYear(d.end) : "");
    tip.style.display = "";
    tip.classList.remove("hidden");
    // 定位到被点都城投影（按 name 取对应 capMarker，而非固定第一个）
    const cm = capMarkers.find(m => m.name === name) || capMarkers[0];
    if (cm) { const p = T.project(cm.x, cm.y, cm.z); if (p) { tip.style.left = Math.min(p[0] + 14, T.size[0] - 200) + "px"; tip.style.top = Math.max(p[1] - 14, 8) + "px"; } }
    clearTimeout(capTipTimer);
    capTipTimer = setTimeout(() => { tip.classList.add("hidden"); }, 3000);
  }
  function pick(e) {
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left, py = e.clientY - rect.top;
    let best = null, bd = 16, bestCap = false, bestCapD = 1e9;
    T.updateVP();
    markers.forEach(m => { // 普通事件/人物/地点优先
      const p = T.project(m.x, m.y, m.z);
      if (!p) return;
      const d = Math.hypot(p[0] - px, p[1] - py);
      if (d < bd) { bd = d; best = m; bestCap = false; }
    });
    capMarkers.forEach(m => { // 都城：仅在没有更近的普通标记、且明显更靠近时才命中（同位置如“洛邑/百家争鸣”优先事件）
      const p = T.project(m.x, m.y, m.z);
      if (!p) return;
      const d = Math.hypot(p[0] - px, p[1] - py);
      if (d < bestCapD) bestCapD = d;
    });
    if (bestCapD < bd && bestCapD < 20) { // 都城明显更近
      const cm = capMarkers.reduce((a, m) => { const p = T.project(m.x, m.y, m.z); const d = p ? Math.hypot(p[0]-px, p[1]-py) : 1e9; return (!a || d < a.d) ? { m, d } : a; }, null);
      showCapTip(cm && cm.m ? cm.m.name : (bestCapD < 20 ? "都城" : null));
      return;
    }
    if (best && typeof openDetail === "function") { // 事件/人物/地点：选中 + 镜头聚焦高亮 + 详情
      if (typeof select === "function") { try { select(best.id, { source: "roam", depth: 1 }); } catch (e) {} }
      if (typeof focusEntity === "function") { try { focusEntity(best.id); } catch (e) {} }
      openDetail(best.id); return;
    }
    // v45：点击空白地形，反投影射线与地面相交，显示经纬度和 DEM 海拔。
    if (T.matInvert && T.viewProj && typeof T.elevAt === "function") {
      const inv = T.matInvert(T.viewProj); if (!inv) return;
      const nx = px / Math.max(1, rect.width) * 2 - 1;
      const ny = 1 - py / Math.max(1, rect.height) * 2;
      const unproject = z => {
        const x = inv[0]*nx + inv[4]*ny + inv[8]*z + inv[12];
        const y = inv[1]*nx + inv[5]*ny + inv[9]*z + inv[13];
        const zz = inv[2]*nx + inv[6]*ny + inv[10]*z + inv[14];
        const w = inv[3]*nx + inv[7]*ny + inv[11]*z + inv[15];
        return w ? [x/w,y/w,zz/w] : null;
      };
      const a = unproject(-1), b = unproject(1);
      if (!a || !b) return;
      const sample = t => {
        const x = a[0] + (b[0]-a[0])*t, y = a[1] + (b[1]-a[1])*t, z = a[2] + (b[2]-a[2])*t;
        const lng = x / T.SX + 105, lat = 30 - z / T.SZ;
        if (lng < T.LNG0 || lng > T.LNG1 || lat < T.LAT0 || lat > T.LAT1) return null;
        return { f: y - T.heightAt(lng, lat) * T.HSCALE, lng, lat };
      };
      let lo = 0, hi = 0, prevT = 0, prev = sample(0), hit = null, touch = null;
      // 沿视线步进寻找地形表面交点，再二分细化，避免用海平面代替真实山体表面。
      // v45.1：行进范围限相机 2.6×dist 近场（原 96 步铺满 near→far≈400 单位，每步≈7°视角，近景必跳过真实表面）；
      // 越界样本跳过继续（预设机位眼位常在 DEM 外，如海上远眺）；补相切命中（掠射凸脊 f 只触 0 不穿负）。
      const rayLen = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const tMax = Math.min(1, (T.camera.dist * 2.6 + 8) / Math.max(1e-6, rayLen));
      for (let i = 1; i <= 128; i++) {
        const t = (i / 128) * tMax, cur = sample(t);
        if (!cur) { prev = null; prevT = t; continue; }
        if (prev && prev.f >= 0 && cur.f <= 0) { lo = prevT; hi = t; hit = cur; break; }
        if (!touch && prev && prev.f > cur.f && cur.f >= 0 && cur.f < 0.05) touch = cur;
        prevT = t; prev = cur;
      }
      if (!hit && !touch) return;
      if (hit) for (let i = 0; i < 18; i++) {
        const mid = (lo + hi) / 2, q = sample(mid);
        if (!q) break;
        if (q.f > 0) lo = mid; else { hi = mid; hit = q; }
      }
      const hp = hit || touch;
      const elevation = T.elevAt(hp.lng, hp.lat);
      const out = document.getElementById("terrain-query");
      if (out) out.textContent = `${hp.lng.toFixed(2)}°E  ${hp.lat.toFixed(2)}°N · ${Math.round(elevation).toLocaleString("zh-CN")} m`;
    }
  }

  function setRelHighlight(ids) { relSet = new Set(Array.isArray(ids) ? ids : []); kick(); } // V20
  function setRenderMode(mode, note) {
    if (canvas) {
      canvas.dataset.rendermode = mode;
      canvas.dataset.fallback = mode === "webgl" ? "0" : "1";
      canvas.dataset.fallbackReason = mode === "webgl" ? "" : (note || mode);
      canvas.dataset.perfmode = T && T.lowGpu ? "low" : (T && T.software ? "software" : "full");
      canvas.dataset.maxlod = T && (T.lowGpu || T.software) ? "7" : "11";
    }
    window.__ROAM_RENDER_MODE = mode;
    const svg = document.getElementById("map-svg");
    if (svg) {
      svg.style.display = "";
      svg.setAttribute("aria-hidden", mode === "webgl" && T.ready ? "true" : "false");
    }
    const hud = document.getElementById("roam-hud");
    const text = note === "territories-unavailable" ? "疆域数据未加载，已显示二维示意地图"
      : note === "dem-unavailable" ? "高程数据未加载，已切换为二维历史地图"
      : note === "webgl-init-failed" ? "当前设备不支持 WebGL，已切换为二维历史地图"
      : "三维渲染已中断，已切换为二维历史地图";
    if (hud && mode !== "webgl") {
      hud.innerHTML = "<b>二维历史地图</b><br><small>" + text + "</small>";
      hud.classList.remove("hidden");
    }
    if (mode !== "webgl" && canvas && canvas.parentElement && !document.getElementById("roam-fallback-chip")) {
      const el = document.createElement("div");
      el.id = "roam-fallback-chip";
      el.className = "load-chip";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      canvas.parentElement.appendChild(el);
    }
    let chipNote = document.getElementById("roam-fallback-chip");
    if (chipNote) {
      chipNote.textContent = text;
      chipNote.style.display = mode === "webgl" ? "none" : "block";
    }
  }

  function enterFallback(mode, note) {
    active = false;
    inited = true;
    dirty = false;
    fly = null;
    if (raf != null) {
      cancelAnimationFrame(raf);
      raf = null;
    }
    if (T) { T.onTileProgress = null; T.onReady = null; }
    // 二维接管后，不再叠加三维状态、旧都城和投影标签。
    if (chipEl) { chipEl.remove(); chipEl = null; }
    if (labelsEl) labelsEl.replaceChildren();
    window.__ROAM_CAPS = null;
    focus3d = null;
    clearTimeout(ensureFocusRing._t);
    clearTimeout(capTipTimer);
    document.getElementById("focus-ring")?.classList.add("hidden");
    const tip = document.getElementById("map-tip");
    if (tip) { tip.classList.add("hidden"); tip.style.display = ""; }
    if (stripEl) stripEl.querySelectorAll(".on").forEach(b => b.classList.remove("on"));
    if (canvas) canvas.style.display = "none";
    setRenderMode(mode, note);
    if (typeof window.__roamRender === "function" && state.view === "roam") {
      try { window.__roamRender(); }
      catch (e) { console.warn("[roam3d] fallback map render failed", e); }
    }
  }

  function ensure(territoryFailed = false) {
    if (inited || (!territoryFailed && typeof TERRITORIES === "undefined")) { kick(); return; } // 竞态修复：已初始化也要拉起循环
    canvas = document.getElementById("roam-gl");
    hudEl = document.getElementById("roam-hud");
    stripEl = document.getElementById("roam-strip");
    labelsEl = document.getElementById("roam-labels");
    if (!canvas) {
      enterFallback("fallback-2d", "canvas-missing");
      return;
    }
    if (territoryFailed) { enterFallback("fallback-2d", "territories-unavailable"); return; }
    canvas.style.display = "";
    if (!canvas.dataset.contextBound) {
      canvas.dataset.contextBound = "1";
      canvas.addEventListener("webglcontextlost", e => {
        e.preventDefault();
        enterFallback("context-lost", "webglcontextlost");
      }, { passive: false });
    }
    // dem.js 为同步脚本。明确缺失与仍在解码是两种情况。
    if (!window.DEM3D) { enterFallback("fallback-2d", "dem-unavailable"); return; }
    let initOK = false;
    try {
      initOK = !!T.init(canvas, () => {
        if (active) enterFallback("fallback-2d", "dem-unavailable");
      });
    }
    catch (e) { console.warn("[roam3d] WebGL init threw", e); }
    if (!initOK) {
      enterFallback("fallback-2d", "webgl-init-failed");
      return;
    }
    setRenderMode("webgl", "");
    // 解码期间保留可见的 SVG，避免空画布盖住底图。
    if (!T.ready) canvas.style.visibility = "hidden";
    // 全部就绪后才置 active：任何一步失败都回退 SVG，不留半初始化黑屏态
    try {
      fanFallback = T.gl.getParameter(T.gl.STENCIL_BITS) === 0;
      console.log("[roam3d] fill branch:", fanFallback ? "screen fan additive (no stencil)" : "screen-space stencil parity");
      const svg = document.getElementById("map-svg");
      // v30 任务1（黑屏单点修复）：DEM/detail 为 PNG 异步解码，解码完成前 GL 只有清屏色；
      // 此窗口保留 SVG 回退可见，避免「frames 增长但画布空」的首帧竞态空窗
      if (svg && T.ready) svg.style.display = "none";
      const ov = document.getElementById("dynasty-overlay"); if (ov && T.ready) ov.style.display = "none";
      const tip = document.getElementById("map-tip"); if (tip && T.ready) tip.style.display = "none";
      scrProg = T.program(SVS, SFS);
      markerProg = T.program(PVS, PFS);
      try { edgeProg = T.program(edgeVS, edgeFS); }
      catch (e) { edgeProg = null; console.warn("[roam3d] native outline fallback", e); }
      buildStrip();
      buildDynastyCatalog();
      buildLabels();
      bind();
      const r = canvas.parentElement.getBoundingClientRect();
      T.resize(r.width, r.height, renderDpr());
      rebuildQuad(); // 首次填充也必须使用 resize 后的 CSS 尺寸
      const s0 = +document.getElementById("t-start").value, e0 = +document.getElementById("t-end").value;
      switchTo(dynastyOfApp(focusYear(s0, e0)).name, performance.now(), T.DEFAULT_VIEW); // V51-4：首屏中国中心默认 + 按窗口中点定朝代
    } catch (e) {
      console.warn("[roam3d] ensure failed, using 2D fallback", e);
      enterFallback("fallback-2d", "roam-init-failed");
      return;
    }
    inited = true; active = true;
    watchdogReadyAt = 0;
    watchdogSawReadyFrame = false;
    renderErrorRun = 0;
    autoFallbackUsed = false;
    T.onTileProgress = kick; // v58：瓦片完成/补丁生成时唤醒一次渲染，静止地图仍可继续加载细节
    // V54 初始化修复：刚置 active 时 lastSync 多为空（首次走 SVG 分支未存），主动请 app 按当前窗口重算并 sync 一次
    if (typeof window.__roamRender === "function") { try { window.__roamRender(); } catch (e) { console.warn("[roam3d] init render failed", e); } }
    // 地形资产异步就绪后：收起 SVG 回退、重建标记高度/包围盒并拉起渲染
    T.onReady = () => {
      if (!canvas || canvas.dataset.rendermode !== "webgl") return;
      canvas.style.visibility = "";
      const svg = document.getElementById("map-svg");
      if (svg) { svg.style.display = "none"; svg.setAttribute("aria-hidden", "true"); }
      const ov = document.getElementById("dynasty-overlay"); if (ov) ov.style.display = "none";
      const tip = document.getElementById("map-tip"); if (tip) tip.style.display = "none";
      if (typeof window.__roamRender === "function") window.__roamRender(); // 用最新窗口重建标记与都城标签
      else if (lastSync) sync.apply(null, lastSync);
      kick();
    };
    startWatchdog();
    kick();
  }
  function resize() {
    if (!active) return;
    const r = canvas.parentElement.getBoundingClientRect();
    T.resize(r.width, r.height, renderDpr());
    rebuildQuad();
    lastLabelTs = -Infinity;
    kick();
  }
  function sync(s, e, events, persons, places) {
    if (!active) return;
    lastSync = [s, e, events, persons, places || []];
    const era = dynastyOfApp(focusYear(s, e)), name = era.name; // V51-4：焦点年=窗口中点
    const dyn = (typeof DYNASTIES !== "undefined" ? DYNASTIES.find(x => x.name === name) : null) || era;
    const caps = terrOf(name) ? capitalList(dyn) : [];
    // E：有坐标 / 无坐标都城，供联动卡片明示（无可靠坐标不画伪点）
    try {
      window.__ROAM_CAPS = { matched: caps.map(c => c.name), unmatched: unmatchedCapitals(dyn) };
    } catch (e) { window.__ROAM_CAPS = { matched: [], unmatched: [] }; }
    syncMarkers(events, persons, places || [], caps); // V54/E：都城标记（含并存/多都）随当前朝代
    if (terrOf(name)) {
      if (!cur || cur.name !== name) switchTo(name, performance.now());
    } else {
      if (cur) lastLabelTs = -Infinity;
      cur = prev = ghost = null; // 无疆域时期清除上一朝的填色和轮廓
      stripEl.querySelectorAll(".on").forEach(b => b.classList.remove("on"));
      const hud = document.getElementById("roam-hud");
      if (hud) { hud.innerHTML = `<b>${name}</b>　${fmtYear(era.start)}—${fmtYear(era.end)}<br><small>此时期已纳入历史目录与事件检索；当前版本尚无经过核验的独立疆域轮廓，地图保留地形底图，不显示伪精确边界。</small>`; hud.classList.remove("hidden"); }
    }
    kick();
  }
  return {
    ensure, sync, resize, kick, focusEntity, setRelHighlight,
    get active() { return active; },
    onReady() { if (state.view === "roam") ensure(); },
    onTerritoryError() { ensure(true); },
    // 兼容 app.js 的 2 秒检查。已有实例只唤醒，不重复解码或重建 GL 资源。
    reensure: ensure
  };
})();
