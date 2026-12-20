# 华夏星河 · AI 历史文化知识图谱站点（源码仓库）

这是已上线站点 **https://rh6ela95.qwenwork.host/** 的完整发布源码。
纯静态：原生 HTML/CSS/JS + WebGL1，无构建、无框架、无后端，`data.js`/`territories.js`/`hydro.js` 为数据层。

> 本仓库开放给任何人与任何 AI 工具协作修改。改动流程见下文。

## 目录结构

```
index.html      四个视图：关联图谱 / 时空漫游(3D) / 历史编年 / AI 对话
style.css       暗底古籍风 + 年代带视觉令牌（visual.js 同步）
app.js          状态/hash路由/抽屉/时间轴/AI问答（含模型设置）
chronicle.js    V50 历史编年、同期政权检索、双政权时间对照、实体档案、出典与关系追踪（仅使用已有目录/实体）
qa.js           本地图谱检索问答引擎（意图分支 a–i）
data.js         199 实体 / 259 关系 / 朝代 / 事件别名（出典级 source、note 存疑标注）
territories.js  14 朝疆域（自绘示意，非精确历史边界；三国三分/南北朝两块）
terrain3d.js    WebGL1 地形：DEM/china-hi/瓦片四级 LOD、分层设色、逐像素法线、河湖、雾
roam3d.js       疆域屏幕空间模板填充、镜头自适应、HUD、演变条、标注
dem.js / detail.js / china-hi.png / china-hi-m.png   三级高程与脊线残差
hydro.js        Natural Earth 10m 河网（288 段三级宽度，增量编码）+ 36 湖
tiles/{6..11}/  terrarium 瓦片金字塔 + index.json 覆盖清单（按需懒加载）
fonts/          霞鹜文楷子集（SIL OFL）
```

## 本地预览

任何静态服务器即可，例如：`python -m http.server 8123` 后打开 `http://localhost:8123`。
直接双击 index.html 也能跑（无 CSP 限制场景）。

## 协作方式（给人与 AI）

1. **改动约定**：改前先跑 `python check.py`（数据完整性自检），并对修改过的 JavaScript 执行语法检查。本仓库当前版本未包含 `outputs/huaxia-upgrade/tests/` 测试目录，不应将其视为已运行的测试。
2. **数据红线**：人物、事件、典籍须带篇名级 `source`；地点若暂缺独立出典，应在档案中明确标注缺失，不得补造。存疑内容进 `note`，不塞 `desc`；不得编造年份/坐标（坐标须落在 15–55N / 70–140E）；演义传说须注明出处性质。
3. **不要改**：`tiles/` 内已生成瓦片、`china-hi.png`、各文件 `?v=` 版本查询串（升版时统一递增）。
4. **渲染参数**：`terrain3d.js` 的调试通道 `__LAYER`（逐层开关）与 `stats()`/`psat`/`vmax`
   观测字段默认开启，保留勿删——它们是历轮缺陷定位的关键工具。
5. **发布**：本仓库是唯一发布源。推送到 GitHub/Gitee 后：
   - 若开 GitHub Pages：`Settings → Pages → main 分支根目录` 即得公开地址；
   - 或把改动文件发回 QwenWork 会话，由千问办公重新发布到 qwenwork.host。

## 许可与数据来源

- 站点代码：随仓库分发，仅用于本项目。
- DEM：AWS Terrain Tiles（terrarium，public domain）
- 河湖：Natural Earth 10m rivers/lakes（public domain）
- 疆域轮廓：自绘示意，未使用《中国历史地图集》等版权图集
- 字体：霞鹜文楷（SIL OFL，见 fonts/ 目录许可）


## V47 · 历史编年实验室

- 新增独立「历史编年」视图：对现有事件实体进行检索、类别筛选与年代筛选。
- 新增「同一时刻」滑块：按目录起止年列出该年覆盖的王朝、政权与历史时期。
- 新增双条目时间对照：计算目录时间线交集、重叠年数或前后间隔，并可视化两条跨度。
- 点击事件可跳回时空漫游并打开原有实体详情。
- 本功能只呈现 DYNASTY_CATALOG 与 ENTITIES 已有数据；目录时间重叠不推断统属/战争，未绘制的政权不补造疆域。
- V47 将静态资源缓存标记统一升级为 ?v=47，保留 .roam-body 的 overflow-x: clip 修复。


## V50 · 历史档案与关系追踪

- 新增实体档案库，覆盖当前已收录的人物、事件、地点与典籍。
- 支持名称、别名、简介、出典、标签检索，按类型、主题、出典状态筛选，并按年代、关系数量或名称排序。
- 档案检查器展示原始摘要、已有出典、编者存疑说明、坐标字段及直接关系。
- 支持沿现有关系三元组继续探索，并返回最近浏览路径；可跳回原实体详情或在三维漫游中定位。
- 出典缺失只标注为字段未填写，不对史实真伪自动评级；不新增未经核验的历史数据。
- 自检实体数量基线更新为 199，关系数量为 259；其余数据完整性检查保留。
- HTML 直接引用的静态资源与按需加载的 territories.js 缓存版本统一为 V50；瓦片资源继续按原目录清单按需加载。


## V51 · 时空时间轴交互升级

- 可直接拖动时间轴高亮窗口整体平移，保留当前时间跨度；支持鼠标与触控指针。
- 在时间轴上滚动鼠标滚轮，以光标所在年份为锚点缩放时间范围；最小跨度 20 年。
- 新增年份精确定位输入框，公元前年份使用负数；回车或点击定位后，以当前窗口宽度居中显示该年份。
- 新增「全时段」快捷复位；拖动窗口支持键盘方向键、Shift/翻页键及 Home/End。
- 不改变既有朝代点击、双端滑块、播放漫游、事件跳转和三维地图接口。
- 静态资源缓存标记统一为 ?v=51；保留现有数据与疆域图层，不修改 DEM 瓦片。


## V52 · 时间窗口导出

- 新增「导出窗口」按钮，将当前起止年份和窗口内实体导出为 UTF-8 JSON。
- 导出文件包含版本号、生成时间、时间范围、实体数量及实体基本字段。
- 导出只读取当前浏览器内已有数据，不上传到服务器。

## V53 · 键盘与深链保持

- 保留 V51 的时间窗口拖动键盘操作、年份定位和 hash 深链。
- 复制链接后可恢复当前视图、实体焦点与时空窗口。
- 年份输入继续使用负数表示公元前，最小窗口保持 20 年。

## V54 · 资源缓存与发布校验

- 全部 HTML 与按需脚本缓存标记统一升级至 `?v=55`。
- 保留三维地形瓦片、河湖数据和疆域图层的原有加载方式。
- 发布前检查脚本语法、关键控件 ID、时间轴 ARIA 属性和样式溢出修复。

## V55 · 累积发布

- 汇总 V52–V54 的时间窗口导出、深链保持、无障碍与发布校验改动。
- 页面页脚、编年页标题和导出数据统一标记为 V55。
- 数据基线保持 199 个实体、259 条关系、79 项朝代与政权目录。


## V53 修正 · 三维地形渲染与性能优化

- WebGL 地形上下文关闭多重采样和绘图缓冲保留，减少显存占用与驱动同步开销。
- 静止地图停止持续 `requestAnimationFrame`，仅在拖拽、缩放、朝代过渡和高程淡入时绘制。
- 黑屏看门狗采样从逐帧改为节流采样，避免 `readPixels` 造成 GPU 管线同步。
- 根据设备内存、CPU 核心数和触控设备动态限制 DPR，低端设备使用更小的瓦片缓存。
- 细节高程纹理在中低内存设备降采样至 512，瓦片 LRU 在低内存设备收缩至 24。
- 朝代疆域过渡延长至 720ms，旧疆域淡出、新疆域淡入和镜头飞行动画同步。
- 保留 `canvas.dataset.lod`、`dpr`、`tileCache` 等运行时观测字段，便于线上核对性能策略。


## V54 修正 · 三维联动补全

- 三维漫游同时接收当前时间窗口内的事件、人物与地点实体。
- 地点与都城数据使用青绿色地图标记，可直接点击回到实体详情，与疆域切换和时间窗口同步。
- 事件、人物、地点仍复用现有 ENTITIES 坐标与关系数据，不新增未经核验的历史边界。


## V57 画质增强

- 支持高精度片元计算的设备使用 highp 处理高程光照，设备不支持时自动回退 mediump。
- 山地加入轻微环境光与高原冷光，远景使用更平滑的层次雾化。
- 三维标记增加柔和光晕与高光核心，疆域边界增加暗边衬线，提升浅色地形上的辨识度。
- 地图边缘加入低强度暗角，控制面板和朝代 HUD 增加玻璃层次与阴影。


## V58 修正 · 静止状态继续加载地形细节

- 瓦片请求完成、覆盖清单就绪或补丁生成时，主动唤醒一次按需渲染循环。
- 静止地图不恢复持续高频 RAF，只有后台加载进度会触发下一帧。
- 预设视角跳转后会自动继续加载更高 LOD，直到可用细节完成或资源确实不可用。
- 页面资源缓存标记、页脚和 HUD 版本统一更新为 V58。


## V51–V55 综合版（2026-12-18）
时间轴整窗拖拽/锚点缩放/中文年份/中点联动/事件聚簇；疆域 820ms 淡变+镜头飞行+reduced-motion；地形着色中间档+瓦片 9s 超时不再 ERR_ABORTED；V54 都城标记+联动卡片+图例+点击聚焦高亮+首屏自动 sync；移动端紧凑重排；数据不变 199/259/79/14。

### V13 迭代（2026-12-19）
- B 窄窗 min-width:0（band=真实窗口宽）；start/end 上下双泳道各自可抓。
- D 事件锚点按 #timeline 实际宽度动态像素聚类、单行，0 矩形重叠（桌面/手机实测）；点/簇均触发 focusEntity 镜头聚焦。
- C 桌面重排：左上地形面板(max-height 预留左下)、左下联动卡+图例、右列表、底部时间轴，0 浮层交叠、14 条全可点。
- E 多都城(并存/多都，坐标去重)+“无坐标”明示(平城等)+选中关联小列表(取现有 ADJ，最多4条，可点跳转)。
- 数据不变 199/259/79/14；0 控制台 error / 0 失败请求。

### V13.1 验收收尾（2026-12-19）
- 桌面：选中实体后“关联”列表会让左下联动卡变高；地形面板改为运行时按卡片顶边动态让位（`fitRoamPanels`），初始 380px / 选中态 281px，面板底与卡片顶保持 8px 间距，0 交叠。
- 手机：修复 `.link-card` 同时继承 `top:6px` 与桌面 `bottom:40px` 导致卡片被拉成 42vh 的问题（`bottom:auto`）；卡片恢复约 58px，图例隐藏；工具条改为单行横向滚动、控件不竖排；地形面板展开 `max-height:calc(100% - 185px)` 留出底部疆域条。
- 地形成片同口径复测（纯 canvas 中心裁剪）：V50 关中 `mean 120.7 / std 45.2 / dark<40 1.78% / bright>215 0.18%`；本版「唐→关中→静止15s」实测 `mean 140.4 / std 46.2 / dark<40 5.99% / bright>215 1.56%`（std 基本对齐，亮度约高 16%；亮部过曝由 V11 的 9.9% 收敛到 1.56%，无黑褐斑块/竖条纹/竖纹噪点）。
- 缓存：`style v69 / app v67 / roam v67 / terrain v61`；页内仍为 V55 综合版 · 2026-12-19。
- 修复 `onReady` 竞态：若 DEM/细节图在回调赋值前已解码完成，setter 立即执行回调，确保收起回退层、重新 sync 渲染与 `kick` 仍会执行，避免 GitHub Pages 上 3D 地形停在平面底色（表现为只有青色平面与河流；当时 `map-svg` 已 `display:none`，不是 SVG 遮挡）。
- 修复首载瞬态误报：3D 首次 sync 前 `__ROAM_CAPS` 未就绪时不再提前给有坐标都城追加“（无坐标）”；加载完成后按真实 `matched/unmatched` 显示。缓存 `app v68`。

### V14 开发轮（2026-12-19）
- A 独立线性加载进度：terrain3d 暴露 dataset.loadpct(0–100 单调、换机位再单调到100)/loaddone/loadneed/patchready，保留 patchFine；新增轻量状态 chip（桌面顶部中间、手机“图层”右侧同行）“地形细节载入中 x%”→“地形细节已就绪”，不新增请求/预取。
- B 事件锚点：改有界时间跨度锚定簇（不链式）+ 双泳道(i%2) + 按 rowW 自动 span；桌面≈41簇/最大8、手机≈20簇/最大14，2D 矩形重叠 0。
- C 手机工具栏收敛：隐藏低频“导出窗口”，≤560 工具条换两行（roam-bar scrollWidth 375，无横向溢出）。
- 缓存 app69/terrain62/style71/roam68；页内仍“V55 综合版”，SITE_UPDATED 2026-12-19；数据 199/259/79/14 不变。
- QA：0 控制台 error / 0 失败请求；14 朝、焦点年中点一致、唐太宗选窗、无坐标平城、多都城、关联列表、A/B/D/E/F 旧断言均无回归。

### V14.1（2026-12-19）— A 线性进度修复
- 仅改 terrain3d.js：加载进度改为“补丁构建会话”驱动——以本会话 need/done 计瓦片进度(0→85%)，构建后随 patchFine 淡入补到100%；done≤need、pf/真正完成才 100。
- 会话以构建 key 标识：仅当上一段已到达 100 后换新 key 才重置（同一次导航飞行中的 LOD 步进保持进度单调不回退）；不再因 camera.target 移动反复重置，不再在加载态回退 1。
- 验收：关中点击后采样出现 0<pct<100 递增中间态、首次100≈patchFine到位、之后保持100；15s pf=1.00、tiles/frames 稳定、线上 0 error/0 failed。缓存 terrain→63。


### V14.2 (2026-12-19) - patch upgrade fix
- terrain3d updateLOD: when a patch was built while some tiles were still missing (flight/slow net -> coarse parents used), once those tiles arrive the same-key patch is force-rebuilt once, auto-converging to the finer level without wheel/drag/waiting. Missing keys tracked per build (patch.missing); no thrash from unrelated prefetch. terrain v64.


### V14.3 (2026-12-19) - slow-net tile priority
- terrain3d updateLOD: current patch need tiles now have absolute queue priority - prefetch is skipped while a patch is building (lodBusyKey guard) and only runs once the patch is settled; fixes GitHub Pages fresh (slow net) where z7 prefetch starved the 21 needed tiles (stuck loadpct 0 / coarse for 30-40s).
- chip/loadpct must not drop to 0 while upgrading a same-key patch (progress preserved; patchready stays 1). terrain v65. B/C unchanged.


### V15 (2026-12-19) - P0 cold-start (GH slow net), terrain66
- concurrency 6->8; RTT-adaptive: rolling tile RTT, when high (>2500ms) skip neighbour/higher-level prefetch so need tiles get all bandwidth; prefetch already runs only after patch build completes (V14.3).
- need tiles sorted core-first (want-level before parents, center before edge) so central detail arrives first under high latency; no fake data / no clarity reduction.
- P1 diag: ?diag=1 shows tileQueue/active/need/done/loadpct/lod/patchFine/cache/miss/RTT p50+p90/lastErr (non-intrusive, off by default).
- Two-stage core/edge progressive buildPatch intentionally NOT shipped this round (cannot validate GH cold path from here; risks QW std 47.9) - deferred, informed by ?diag data.


### V16 (2026-12-19) - progressive patch attempt (reverted to stable)
- Implemented core/edge two-stage buildPatch (build at coreCount, upgrade via missing). Local test showed FAST/QW net could stick at stage=core/pct<100 -> regressed the guaranteed converge, so reverted build to single-pass + missing-rebuild (V15.1 behaviour) which converges full/pf1.00/已就绪 on both fast and +0.15s-delay. Retained: concurrency8, RTT>2500ms skip-prefetch, core-first need sort, patchstage/patchmissing observation, ?diag=1 panel. terrain67/roam69. GH cold still needs a properly-isolated staged build validated on GH; deferred with ?diag data. QW std/pf/QA preserved.


### V17 (2026-12-19) - core/edge progressive (fixed converge)
- Re-shipped core-first interim buildPatch: interim does NOT release lodBusyKey (single-flight per key, no parallel new-build that previously locked stage=core/pct99); only final (all settled) sets sess.full + releases lock + patchready. loadpct core 0-85 by done/need(full set), full -> 100 monotonic, no reset within key; fast-net pending0 builds full directly (no core lock-in). patchstage=full only after final. terrain68.


### V18 (2026-12-19) - GH-slow provisional (z7 parents first), terrain69
- Only when slowNet (rttEMA>700ms): need tiles re-sorted PARENTS(z7)-first and interim builds a usable provisional patch from real z7 parent/DEM fallback (no fake data); z8 full then enqueued behind and final build upgrades to stage=full. fast net (QW) unchanged: core->full. patchstage adds provisional; loadpct provisional caps 60 monotonic, never resets on upgrade; chip: 快速地形可用·细节载入中 x%. V17 core/edge + single-flight lock preserved; QW fast path verified base->core->full 0 error. terrain69.


### V19 (2026-12-19) - concurrent provisional (no z8 delay), terrain70
- Fixes V18 lesson: provisional is CONCURRENT, not serial. need order unchanged (z8 center-first, parents appended); on slow net (rttEMA>700 or first batch >1.5s) an interim patch is built early from whatever real tiles returned (z8 center + real z7 parent/DEM fallback, no fake data), patchstage=provisional (pct<=60), chip 快速地形可用·细化 x%. z8 full continues in the same queue and converges to stage=full/pct100/pf1.00 exactly as V17 - provisional never blocks or delays full. Fast/QW net: rtt low -> core->full unchanged (verified local: fast base->core->full, slow base->provisional->full). terrain70, roam69, stageDone/stageNeed diag added.


### V20 (2026-12-19) - lightweight relation highlight, app70/roam70/style72
- Select an entity -> take up to 4 existing ADJ relations (no new edges/coords/requests). Roam3D.setRelHighlight draws a cyan halo ONLY on already-on-canvas markers (drawn under normal dots, non-occluding); relcount dataset. Right list rows in relation set get .rel-hit + a small badge; card relation block adds 部分关联不在当前时间窗 when applicable; timeline shows up to 4 thin .rel-tick marks. Clear/switch removes old highlights. V19 terrain/progress untouched.


### V21 (2026-12-19) - mobile roam-bar 3->2 rows, style74/app71
- Mobile-only: hide standalone #roam-fullscreen/#immersive-btn in roam-bar and add 全屏/沉浸 entries inside the 更多 menu (forward to the real buttons). <=420 further compacts year-input/select/gaps. Result: bar height 118 -> ~79px (2 rows) at 375/390/412, card top 206 -> 166; desktop 1280 unchanged (buttons visible, 14 strip). No terrain/progress/relation changes.


### V21.1 (2026-12-19) - <=350px roam-bar to 2 rows, style75/app72
- Only @media(max-width:350px): hide standalone #time-reset-btn and expose it via the 更多 menu (#more-reset forwarding); tighter year-input/select/gaps/font. 320x568 roam-bar 115px(3 rows) -> ~76px(2 rows), card top 244 -> ~205. 360/375/390/412/768/1280 unchanged. No terrain/relation/progress change.

### V22 (2026-12-19) - LOD build session guard (ChatGPT-authored; terrain v71)
- terrain3d.js: buildId + viewport key per patch build; stale core/edge callbacks cannot mutate the live session (seenKeys/ownKeys per g.need). Cached and tileMiss tiles settle without remaining; per-job 11s watchdog keeps active/queue terminal so a hung request cannot pin active=1.
- Stage/readiness: stage=base|core|full|fallback; patchFine>=0.999 only when full z8 set is built; loadpct 0->100 monotonic; patchready=1 only at full. ?diag=1 adds buildId/stage/remaining/queue/active/need/done/loadpct/LOD/RTT p50/p90/lastErr/tileTrace.
- Verified locally (clone): first patchFine 3.15s, loadpct 100@3.15s, done=need=21, stage full, 15s/25s stable, mean137.5/std48.4, console/page errors 0; qa_v14 56/56. No z7 provisional yet; GH slow-CDN startup remains for the next ChatGPT step.

### V22.1 (2026-12-19) - slow-CDN z7 parents -> provisional; progress/chip guard (ChatGPT-authored; terrain v72, roam v71)
- terrain3d.js: z7 parent tiles are queued ahead of z8 need while all z8 requests still run concurrently in the same pump. Parent bytes enter bytesMap so buildPatch can use its existing parent fallback. On slow RTT (>1400ms) with all parents ready, or after 6.5s with >=2 parents ready, an interim provisional patch is built (allowCoarseGaps for the remaining regions); patchFine is forced to 0 and patchready stays 0. coreBuilt is only set after buildPatch returns true; z8 settlement still ends in doBuild(true) -> full. Fast QW keeps the normal full path.
- Progress/chip: new build id resets loadProgMax so deep-link reload cannot inherit stale 100%; patchready requires stage=full && full && loadpct=100; chip shows 已就绪 only for full, 父级地形可用·细化加载中 for provisional, 核心细化加载中 for core.
- Verified: local fast fresh remains full (pf2.74s, loadpct 100@2.74s, done=need=21, mean138.3/std47.9, 0 errors). GH slow-CDN fresh 唐->关中: to be recorded after live re-test.

### V22.2 (2026-12-19) - truthful overview/deep-link chip + RAF reschedule (ChatGPT review; roam v72)
- Deep-link correction after live diagnostics: `T.ready` is already true, roam3d is active, and the page is at the default far camera (dist≈86, want=z6), so updateLOD correctly stays at base/LOD6 with buildId=0; it is not a build being skipped. Clicking a terrain preset (e.g. 关中, dist≈34) starts buildId>0 → full.
- roam3d.js: frame() now keeps requesting RAF while `T.ready` is false (reschedules instead of returning); updateLoadChip() shows "地形准备中…" before terrain ready and "地形总览 · 选择地形区域查看细节" when base/buildId=0 at overview, eliminating the stale "载入中 100%".
- Verified: local fast remains full (pf3.47s, loadpct100@3.47s, done=need21, 0 errors); deep-link headless shows chip overview and no errors; clicking 关中 then builds. QA to re-run on both hosts after publish.

### V22.3 (2026-12-19) - slow-CDN early provisional from first two z8 + early china-hi (ChatGPT P1; terrain v73)
- ChatGPT P1: `maybeParent` now allows `earlyOwn` (>=2 real z8 own tiles + isSlow()) to build a real provisional even before two z7 parents arrive; `allowCoarseGaps=!complete` fills the rest with parents/DEM; patchFine stays 0 / patchready 0 / pct<100. z8 queue continues; full remains final.
- `hiWant` switched from `camera.dist<60` to `lodLevel>=7`, so china-hi preloads as soon as detail LOD is entered while overview lod6 does not pre-request.
- Verified: local fast remains full; GH slow-CDN cold runs to be re-tested after publish (target: stage=provisional/patch=on with ~2 z8 replies, honest pct/patchFine, eventually full).

### V22.4 (2026-12-19) - low-GPU / non-WebGL fallback + lowgpu mode (ChatGPT P1; terrain v74, roam v73)
- `?lowgpu=1` or `?perf=low`: `perfmode=low`, `maxlod=7`, DPR=1, no china-hi, no prefetch; `?lowgpu=1` test showed only z6/z7 tile requests, hi off, full at z7.
- Explicit render states: `canvas.dataset.rendermode` = `webgl` / `fallback-2d` / `context-lost` (also exposed via `Terrain3D.renderMode`, `window.__ROAM_RENDER_MODE`), with `fallbackReason`.
- WebGL init failure or `webglcontextlost`: 3D canvas hidden, existing SVG 2D map + markers reused (`renderRoam` via `window.__roamRender`), user sees "二维历史地图 / 当前设备不支持 WebGL..." or "三维渲染已中断..."; timeline/list/selection drawer still work.
- Verified: forced no-WebGL → fallback-2d, canvas hidden, svg visible (78 g nodes, 48 roam items), clicking item opens `drawer open`, 0 page errors, no tile requests; simulated WEBGL_lose_context → context-lost, svg visible, click opens drawer, 0 page errors; normal QA 56/56 to re-run after publish.
- Integration fix: roam-hud is display:none in CSS, so the fallback notice now also renders as a visible `.load-chip` (`#roam-fallback-chip`) saying “当前设备不支持 WebGL，已切换为二维历史地图” / “三维渲染已中断，已切换为二维历史地图”; roam v74.

### V22.5 (2026-12-20) - automatic no-frame / render-error fallback + accessible SVG markers (ChatGPT P1-2; roam v75, app v73)
- No-frame auto fallback: after `T.ready`, if no successful frame arrives within ~4.5s, `startWatchdog()` calls `enterFallback("fallback-2d","no-frame-after-ready")`; DEM decoding time is excluded; a successful frame resets the timer. Three consecutive frame errors switch to `fallback-2d` with reason `render-errors` and do not surface uncaught errors.
- Fallback SVG markers now use a shared `bindRoamSvgMarker(g,e)`: `role="button"`, `tabindex="0"`, `aria-label="人物/事件/地点/都城：name"`, and both Enter and Space activate selection + detail drawer; places use the “地点/都城” category. Rebuilt markers remain keyboard accessible.
- Fault-injection acceptance (local): freeze `requestAnimationFrame` after load -> fallback within ~5s; override `Terrain3D.render` to throw 3 times -> fallback-2d with 0 pageerror; Tab focuses a marker and Enter/Space opens the detail drawer; normal WebGL path QA 56/56.

### V22.6 (2026-12-20) - P2 narrative linkage first step (ChatGPT P2; app v74)
- Selecting an event or person (with lng/lat) in roam now follows the full narrative chain: focus year -> time-window midpoint -> dynasty territory/HUD -> 3D terrain camera fly to the entity -> focus ring -> related-person highlight.
- `select()` schedules `Roam3D.focusEntity(id)` in the next animation frame (only when view=roam, entity has coordinates, `moveTime !== false`, and `Roam3D.active`; stale/fallback states are skipped safely). No roam3d.js or terrain scheduling changes.
- Relation highlight now prioritizes related persons before other links (all ADJ links, unique, first 4); `Roam3D.setRelHighlight` / `canvas.dataset.relcount` and right-side relation UI continue to use existing data.
- Verified: selecting an event/person moves the window midpoint to its year, switches HUD/dynasty, moves the 3D camera target, shows the focus ring, updates relcount and capitals; fallback 2D still opens detail; normal QA 56/56.

### V22.7 (2026-12-20) - unified narrative focus entry for drawer relations and roam list (ChatGPT P2-2; app v75)
- Added `openRoamNarrative(id, source)` after `select()`: if the app is not in roam view it first calls `switchView("roam", true)`, then `select({depth:1,moveTime:true})`, then `openDetail(id)` — so graph-drawer relations also enter the full narrative chain.
- Drawer relation items (`.d-rel`) and right-side roam list items (`.roam-item`) now call `openRoamNarrative`; both click and Enter/Space are handled (Space prevented from scrolling). The old list's direct `focusEntity` call is replaced by the unified `select()` path.
- Verified: from roam list and from graph drawer, selecting a related person/event sets window midpoint to its year, switches HUD/dynasty/capital, moves terrain camera, shows focus ring, keeps drawer open, updates relation highlight; Enter/Space supported; normal QA 56/56.

### V22.8 (2026-12-20) - narrative browser Back chain (ChatGPT P2-3; app v76)
- `switchView(name, push)` now writes the new history entry up front when `push` is true, then renders, so `renderRoam()`'s replaceState no longer overwrites the previous entry. Plain time-axis input and other internal replaces still do not add history entries.
- `applyHash(h)` now calls new `restoreRoamNarrative(id)` when `h.view === "roam"`: it re-selects the entity without moving time (`push:false`), opens its drawer, and restores the camera via `Roam3D.focusEntity(id)` when available (with a bounded retry while WebGL is becoming active). Clearing focus hides the ring and relation highlights.
- `sameWindow` no longer treats `h.start == null` as matching a roam window, so returning from roam to a hash without a window restores correctly.
- Verified: 孝文帝改革 → 北魏孝文帝 → 孝文帝改革 → browser Back restores each entity, window, dynasty, camera, focus ring and drawer; history grows one entry per user narrative click; normal QA 56/56.

### V22.9 (2026-12-20) - lightweight relation-path hints (ChatGPT P2-4; app v77, style v76)
- `markRelationUI()` now maintains a compact `#rel-path-hint` above the roam list (`路径：当前实体 → 关联实体、…`, at most 4 existing `state.relIds`), shown only when a focus entity with relations is selected; it hides on focus clear and when no-focus roam state is restored.
- Relation badges and time-axis relation ticks use the same "current → related" wording in their title; the link card title becomes `当前实体 → 关联`, and the drawer title becomes `当前实体 → 图谱关联（n）`.
- Drawer relation items gain `aria-label`/`title` with direction-aware wording (`out` uses `当前 → 关联：关系`; `in` uses `关联 → 当前：关系`), so incoming relations remain semantically correct.
- Integration fixes: returning to a no-focus roam via Back now refreshes `markRelationUI()` and `updateLinkCard()`, hiding the path hint and clearing the stale left-card relation block; no layout/WebGL/router changes beyond the previous P2-3 rules.
- Verified: 王羲之 → 兰亭雅集 shows hint/badge/tick/card/drawer labels; after clicking the relation and using Back twice the hint and left-card relations disappear in the no-focus state; history and normal QA unchanged (local/QW/GH 56/56).

### V23.0 (2026-12-20) - clickable relation micro-links (ChatGPT P3 first step; app v78, style v77)
- `markRelationUI()` now turns the relation path hint into an interactive micro-chain: `#rel-path-hint` is a `role="group"` landmark (`aria-label="当前实体的关联路径"`), the origin label `.rel-path-label` reads `路径：当前 →`, and each related entity is a native `button.rel-path-link` (with `data-id` and `aria-label="从当前打开关联目标"`).
- Clicking a micro-link calls the existing `openRoamNarrative(target.id, "rel-path")`, preserving the P2 narrative focus, time window, dynasty, camera, drawer and browser history; Back restores the previous entity and its relation hint. No terrain scheduling, layout structure or WebGL changes.
- Keyboard Enter/Space works through native buttons; 2D fallback uses the same click handler and history chain. Plain timeline dragging does not add history entries.
- Verified: 王羲之 → 兰亭雅集 button focusable/clickable by mouse and Enter/Space; 兰亭雅集 opens with full narrative focus; Back restores 王羲之 window, camera, focus ring and drawer; fallback works; local/QW/GH QA 56/56.

### V23.1 (2026-12-20) - P3-2 relation-chain keyboard focus and mobile entry fixes (ChatGPT P3-2; app v79, style v78)
- `markRelationUI()` caches the relation-path key (`origin.id/...targets`) and only rebuilds the hint when the group actually changes, so repeated redraws preserve the native buttons and keyboard focus.
- Drawer focus: the drawer starts `inert` and is made non-inert before opening; `closeDrawer(toPath)` (close button, mask and Escape) returns focus through `focusRoamPath()` to the first `.rel-path-link` of the current focus entity. If the roam list is collapsed, focus goes to the `列表` opener instead, keeping the list collapsed; one Enter opens the list and focuses the first micro-link, and the next Enter follows it. Fallback returns focus to a valid previous target or the active view tab, never leaving focus inside the closed drawer.
- `setList()` now mirrors collapsed state with `inert`; collapse focuses the `列表` opener; opening the list scrolls to top and focuses the path link (or the collapse button when there is no path).
- Path hint wrapping: the single-line ellipsis is removed so all relation micro-links stay visible (at 1280px 诸葛亮's four links wrap to two lines; `scrollWidth === clientWidth`); font 12px, links wrap with `overflow-wrap:anywhere`, touch targets at least 44px on coarse pointers.
- Mobile overlay fixes: the closed drawer is parked at `right:-100vw` (500px viewport: rect left=500, no slice on screen); on ≤560px the `列表` opener is placed above the bottom strip (`bottom:46px`) with list z-index raised so the linked relation card no longer intercepts its clicks (375px hit-test lands on `#roam-list-open`).
- Verified: local desktop natural keyboard chain (Esc → focused `兰亭雅集` → Enter → Esc → `王羲之` → Tab → `会稽` → Space → Back×2); fallback keyboard chain; mobile 375 collapsed-list chain (Esc → `#roam-list-open` → Enter opens list and focuses `兰亭雅集` → Enter opens it); mobile 375/500 no horizontal overflow; local/QW/GH QA 56/56.

### V24.0 (2026-12-20) - High-resolution overview terrain and adaptive ridge detail (Q1, quality-first; terrain v75)
- Quality pivot: feature work is frozen; the current focus is visual quality of the 3D terrain. This first quality step makes the existing 1600×1200 `china-hi` relief participate in the desktop national overview (LOD6) instead of waiting for LOD7: `hiWant = lodLevel >= (MOBILE ? 7 : 6) ? 1 : 0`. Mobile keeps the original LOD7 threshold and remains `hi=off` at overview.
- `loadHi()` now wakes a sleeping render loop when the hi-res texture arrives late (`hiLast = 0; notifyTileProgress()`), so a slow `china-hi.png` still appears at overview without any pointer/keyboard input and the RAF loop settles afterwards.
- The overview now keeps the full hi-res elevation colouring but uses an adaptive hi-res normal weight so high-DPI screens do not become too dark or grainy. `overviewScale = clamp((gl.drawingBufferWidth - 1500) / 800, 0, 1)`; `overviewHiNormal = !MOBILE && lodLevel === 6 ? 0.50 - 0.18 * overviewScale : 1.0`; applied via the existing `uHiNOn` uniform. Effective X: 0.50 up to 1500px draw width, 0.406 at 1920, 0.334 at 2240, 0.32 at 2300px and above; LOD7/8 and mobile remain 1.0. No extra texture samples, draw calls, shader branches, data or routing changes.
- Verified on real D3D11 RTX 5070 (headless Edge, not SwiftShader), 0 page errors. ROI canvas metrics (base = same code with `__LAYER.hi=0`, final = adaptive V24.0):
  - 1280×800 DPR1 (drawW 1280 → X 0.50): mean 145.0, std 38.0, sat 69.9, sharp 5218 (+27%), edge 18.4, localstd 12.9, dark<40 3.19% (base 144.8/4097/2.83).
  - 1440×900 DPR1 (1440 → 0.50): mean 145.7, sharp 5515 (+43%), dark 2.70% (base 147.6/3869/2.19).
  - 1920×1080 DPR1 (1920 → 0.406): mean 142.6, sharp 5910 (+106%), dark 3.31% (base 147.3/2872/2.23).
  - 1280×720 DPR2 (drawW capped to 2240 → 0.334): mean 140.4, dark 3.03%, sharp 1257 vs 798 base (DPR2 is capped at 1.75 by the existing `renderDpr()`; recorded as a known 0.6 under the 141 target).
  - 1600×900 DPR1.5 (2400 → 0.32): mean 142.0, sharp 3079 (+101%), dark 2.93% (base 146.8/1534/2.11).
  - 2560×1440 DPR1 (2560 → 0.32): mean 142.4, sharp 4657 (+154%), dark 3.44% (base 148.7/1833/2.09).
  - Mobile 390×844: `hi=off`, mean 152.3, unchanged; xian closeup: tiles 65, patchFine 1.00, frames 883 vs 886.
  - Hi-res delayed 8s: hi=off/frames 765 before release; after release hi=on/frames 820 then stable, 0 errors, no input required.
- Regression: local QA 56/56; app79 / style78 / roam75 / terrain75 unchanged otherwise. Q1.1/Q1.2 review by ChatGPT: Q1 direction accepted, single X rejected for high-DPI darkening, adaptive X accepted and frozen as V24.0.

### V24.0.1 (2026-12-20) - Keep rendering until the region patch has fully faded (terrain v76, roam v76)
- Q1 acceptance exposed a pre-existing transition bug: after `关中 → 全国`, the last rendered frame could still contain the fading region patch drawn over the base (looked like dense brown hatching across China, and the load chip stayed "地形细节已就绪"). A single later `kick()` cleared it, proving the final base frame was never drawn.
- Root cause: `roam3d.js` continued RAF only for `fly/ghost/prev/territory/hi`; it did not know that `terrain3d.js` still had `patch.fadeOut` in progress. When the fly ended at the same moment the patch fade began (200 ms), the loop stopped after the first fade frame, leaving the old patch alpha on screen.
- Fix: expose `Terrain3D.patchFading = !!patch && !!patch.fadeOut`; include it in `anim`, the `finally` RAF continuation and the 600 ms watchdog in `roam3d.js`. No shader, texture, sampling or layout change; app79 / style78 unchanged.
- Verification: overview → 关中 → 全国 now ends clean at 1600×900 DPR1.5 and 1440×900 DPR1; frames continue through the patch fade then settle; previously the final frame was byte-identical to a manual kick-cleared frame; local QA 56/56; QW/GH QA 56/56; visible Edge `全国 → 关中 → 全国` chip returns to "地形总览" with no hatching; V24.0.1 published to both hosts.

### V24.1 (2026-12-20) - Territory fill legibility, closeup tint and high-DPI alignment (Q1 follow-up; roam v77)
- ChatGPT reviewed `ef5d53f` and produced `v24.1-fill-ef5d53f.patch` (applied to `roam3d.js`, `index.html`; app79 / style78 / terrain76 unchanged).
- `fillAlpha(dist)` now fades quickly in closeups and stays light in overview: `t = clamp((dist - 34) / 50, 0, 1)`, `alpha = 0.055 + 0.085 * t²(3 - 2t)` (was 0.10 at ≤25 / 0.25 at ≥84). At Guanzhong distance ~34 the fill is 0.055 instead of 0.10, so terrain is no longer tinted heavy purple; at overview ~86 it is 0.14.
- High-DPI shading alignment: the screen-space territory shader divided `gl_FragCoord.xy` by CSS-space `uRes`; it now uses `uBufferSize = gl.drawingBufferWidth/Height`. This keeps the terrain-shaded fill aligned to the pixel buffer at DPR > 1.
- Initial fill geometry: `rebuildQuad()` moved after `T.resize(...)` so the first territory fill uses the resized CSS dimensions (previously the first build could use stale/default size, explaining intermittent missing fills on deep links). `fill` dark underlay reduced from `0.30 * alpha/0.45` to `0.20 * alpha`. When a period has no territory layer, `cur = prev = ghost = null` so the previous dynasty's fill/outline cannot linger.
- Verification: local QA 56/56; three fresh 1600×900 DPR1.5 deep-link runs produced identical overview fill; `全国 → 关中 → 全国` returns clean with patch off and frames settling; closeup fill was visibly lighter than V24.0.1 while boundary lines remain. Published to QW/GH; QA both 56/56.

### V24.2 (2026-12-20) - Antialiased vector territory outlines, CSS-pixel width at every DPR (Q2; roam v78)
- ChatGPT reviewed `46e0473` and supplied `v24.2-outline-46e0473.patch`; only `roam3d.js` and `index.html` change; app79 / style78 / terrain76 unchanged.
- Root problem: WebGL `lineWidth` was limited to `[1,1]` here, so the requested `1.2` became one physical pixel — outlines thinned at high DPR, stair-stepped on diagonals, and dark/light lines had the same width.
- `drawOutline()` now uses a new screen-space triangle-strip program (`edgeProg`, `drawEdge`) for solid territory outlines. Geometry is built in CSS pixels: half-width 0.60 CSS px for the ink core, rim to 1.05 CSS px (≈2.1 CSS px dark outer edge); the feather is `aa = 0.5 * cssWidth / drawingBufferWidth` (one physical pixel), smoothed with `smoothstep` in `edgeFS`. `uLine/uDark/uAlpha` come from the existing polygon palette; joins clamp the miter to `radius / max(0.5, 1 + dot)`, zero-length/duplicate closing points are removed, and the first pair is appended to close the strip. One draw per polygon (instead of two `GL_LINES` passes); dashed ghost transitions still use native lines; if the new program fails to build, `drawOutline` falls back to native lines with a console warning.
- Verification: no fallback warning and 0 console/page errors; local QA 56/56; stationary after settle: 0 frames over 2.5 s (RAF sleeps). Visual checks: 两晋 overview (`1600×900` DPR1.5) continuous outline, stair steps reduced; 唐西北 at DPR1 and DPR2 — long diagonal outline clear, consistent thickness, no gaps/spikes; 南北朝 multi-region corners no visible seam/clump; 关中 closeup retains V24.1 terrain and lighter fill; 全国→关中→全国 clean, no hatch; mobile 390×844 QA passes.
- ChatGPT's independent SwiftShader geometry test: equivalent outlined width 1.578 / 1.586 / 1.571 / 1.581 / 1.572 CSS px at DPR 1 / 1.25 / 1.5 / 1.75 / 2 (max difference 0.95%), no broken sample columns, GL error 0.

### V24.3 (2026-12-20) - Soft marker edges, hollow relation halo and DPR-consistent marker sizes (Q3; roam v79)
- ChatGPT reviewed `2baef20` and supplied `v24.3-markers-2baef20.patch`; only `roam3d.js` and `index.html` change; app79 / style78 / terrain76 unchanged.
- Marker blending restored: `drawMarkers()` previously ran after `gl.disable(gl.BLEND)` and `gl.depthMask(true)`, so the shader's pre-computed soft `edge` alpha could never blend. Now markers render with `gl.BLEND` enabled and depth writes off (terrain depth test stays on); a `try/finally` restores `depthMask(true)` and disables blend afterwards.
- Relation halo: the cyan ring used to be a large opaque disc; `PFS` now has `uHalo` and outputs `0.84 * smoothstep(0.16, 0.29, r) * edge`, making a hollow gradient ring that leaves the original colored marker visible in the centre. The ring is drawn first (18×CSS px), then normal markers, then capitals.
- Marker size is derived from actual render scale: `px = gl.drawingBufferWidth / max(1, T.size[0])`; normal 8px, capital 17px, halo 18px all × px. This keeps physical size consistent when DPR is capped (`renderDpr`) or uses low-power scaling.
- Verification: local QA 56/56, 0 console/page errors; 两晋 overview markers look rounder/softer; Tang/关中 capital 长安 gold disc intact; `setRelHighlight(['p16','e10'])` gave `relcount=2` and visible cyan hollow rings around 诸葛亮(成都) and 赤壁之战; mobile 390 markers no longer oversized, no overlap; 全国→关中→全国 returned clean (`lod=6,patch=off`, 998 frames) with no residue. ChatGPT SwiftShader check: normal/capital/halo stay 8 / 17 / 18 CSS px at 1280 DPR1, 1280 DPR2 (actual 1.75) and mobile 390 (actual 488/390 ratio), blend on + depth write off during draw, state restored afterwards.

### V24.3.1 (2026-12-20) - P0: out-of-coverage tiles no longer block loading; fallback never masks the base terrain (terrain v77, roam v80)
- Found in visible Edge on QW: clicking **华北** left the chip at “地形细节载入中 85%” >23s, with a large teal rectangle where base terrain had been hollowed out, and rendering stopped. Reproduced on localhost too, so this was not a slow-network-only bug.
- Root cause: the 华北 viewport requested `z8 x=8 y=0..2`, but `tiles/8` covers only `x=1..7` (those three tiles are outside the dataset). They were counted in `need`/`missing` forever, so `patchfine` never reached full; the fallback patch still went through the stencil-mask path, cutting the base terrain, and the chip never received a completion state. A second issue was that `covers[z]` was not awaited for all zooms before queueing requests.
- ChatGPT supplied `v24.3.1-terrain-p0b-77aec02.patch` (base `77aec02`). Changes: `need` is filtered against the tile manifests after `coverReady` (and `loadTile` waits for its manifest); out-of-coverage tiles are counted separately as `dataset.patchoutside` and never requested/retried; fallback completion sets `loadpct=100` while truthfully keeping `patchready=0`; stencil base-masking is only allowed for an opaque, current, fully-loaded `full` patch, so provisional/core/fallback/fade patches draw over the intact base; the chip shows “地形已显示 · 局部使用父级地形” for fallback, “细节暂不可用 · 已显示基础地形” when no patch is present, and “地形细节已就绪” only for full; leaving a close-up for the 全国 overview cancels recovery/retry timers and resets the session; cover `index.json` fetches have a 9s abort timeout.
- Local verification (1600×900, DPR 1.5, MS Edge WebGL): 华北 ends `need=23 done=23 patchoutside=3 patchretry=0 loadpct=100 mask=0 patchstage=fallback`, `frames` settles at 768, chip “地形已显示 · 局部使用父级地形”, no teal rectangle, no console/page errors; local QA 56/56. Live QW/GH verification follows this entry.

### V25.0 (2026-12-20) - 关系路径探索器（graph-view relation-path explorer; app v80 / style v79）
- 目标：回答“两个实体是怎么连起来的”。在关联图谱工具条新增「关系路径」按钮（`#btn-rel-path`），打开 `role=dialog aria-modal` 对话框（`#relpath-dialog`）。
- 输入起点/终点实体全名（`<datalist>` 候选，自动 trim；若当前已选中实体则自动填入起点）；「查找路径」或回车触发。
- 算法：在现有 `RELATIONS`（含 `RELATIONS.push` 追加）的无向邻接上做 BFS 求最少关系数最短链；方向严格按关系原始 `s→t` 渲染，正向 `A —关系→ B`、反向 `A ←关系— B`。qa.js 的 `ADJ/findPath` 未改动，探索器自带只读 BFS。
- 结果区 `aria-live=polite`：显示“相隔 N 跳”与完整链条；链上每个实体名为可点击按钮，点击后关闭对话框并 `select + openDetail` 打开该实体详情。边界中文提示：请填写（空）、起点与终点相同、指出哪个输入不存在、未找到连接路径（不同连通分量）。含「交换」⇄ 与「关闭」；Esc 关闭并把焦点还给触发按钮；焦点进入对话框并被 `trapFocus` 约束。
- 数据不变：未新增/修改任何 `ENTITIES`/`RELATIONS`；不引入依赖；纯静态。375px 手机视口对话框不溢出、无整页横向滚动，小高度时内容可滚动。结果附说明“仅表示现有资料中的关联链，不代表因果或史实结论”。
- 验收（Playwright / Edge 无头）：孔子→秦始皇 4 跳、蔡伦→毕昇 3 跳、李白→孔子 6 跳，方向/关系名正确；孔子→孔子 提示相同；不存在实体 指出输入；孔子→五四运动 提示未找到路径；中间节点可打开详情；Esc 焦点回按钮；pageerror 0、无新增 console error；既有 QA/自检通过。

### V25.1 (2026-12-20) - Q4 terrain light/colour: elevation-graded lowlands, warm lit slopes and cool shadow fill (terrain v78)
- ChatGPT reviewed `e63167e` (V25.0) with real DEM / hi textures / the production terrain shader and supplied `v25.1-q4-e63167e.patch`; only `terrain3d.js` and `index.html` change. `terrain3d.js?v=78`; roam v80 / app v80 / style v79 remain unchanged. No feature or data changes.
- Problem evidence (1280×558 canvas, DPR1): 关中 had 126,677 pixels of the exact same lowland colour RGB(150,182,154) (17.7%), and 5.44% of centre pixels were darker than 40; below 150 m detail normals were disabled and below 600 m the shader used a flat mint lowland base.
- Lowlands: `low = clamp(eH/900, 0, 1)`; base low colour mixes grass green `(0.805,0.875,0.71)` to warm hill `(0.915,0.90,0.755)`, then blends back to the original highland palette above 900–2100 m. Lit slopes receive a subtle warm rock term `+ m*(1-snow)*vec3(0.050,0.051,0.033)` and a slope-facing shade term; shadowed slopes get a small cool fill `+ m*(1-d)*vec3(0.009,0.015,0.025)`. Snowline and highland brightness logic are unchanged; normals were not strengthened.
- Diagnostics: `dataset.hi` / `dataset.himix` now update on the current drawn frame, so the final stationary state reports `hi=on, himix=1.00` instead of the previous stale fade value.
- A/B acceptance (`q4_probe.py`, 1280×800, three scenes; base = V25.0 `e63167e`, candidate = V25.1):
  - DPR1: overview mean 146.33→146.26, dark% 2.49→1.76, sharp 5131→4855 (94.6% of baseline); 关中 mean 141.30→140.46, dark% 5.43→3.81 (−29.8%), sharp 11281→10516 (93.2%); 华北 mean 150.65→149.52, dark% 0.96→0.59, sharp 4316→4020 (93.1%).
  - DPR1.5: overview mean 143.14→143.28, dark% 3.27→2.23, sharp 5800→5419 (93.4%); 关中 142.03→141.20, dark% 5.28→3.68 (−30.3%), sharp 7711→7169 (93.0%); 华北 150.93→149.84, dark% 1.02→0.64, sharp 3495→3218 (92.1%).
  - All mean shifts are within ±3; 关中 dark-pixel share falls 30% (target 15–35%); sharpness stays >92% of baseline; bright-pixel share stays ≤1.08%; pure sea pixels unchanged. DPR1 and DPR1.5 shifts are consistent.
- Stability: probe reports overview `hiMix=1.00`, 关中 `full/patchFine=1.00/mask=1/need=21`, 华北 `fallback/patchFine=0.84/mask=0/need=23/outside=3`, GL error 0 in all scenes; local QA 56/56; `node --check terrain3d.js` passes. Live QW/GH and visible-Edge acceptance follow.

### V25.2 (2026-12-21) - Q5: feathered north-west data edge and layered coastal shallows (terrain v79)
- ChatGPT Q5 patch (`v25.2-q5-df2abfb.patch`, base `df2abfb`) applied to `terrain3d.js` and `index.html` only; `terrain3d.js?v=79`, while roam v80 / app v80 / style v79 stay unchanged. Graphics-only; no feature or data change.
- North-west DEM edge: the old `smoothstep(0, 3, dEdge)` rectangle is multiplied by two additional ramps — `wx = smoothstep(0, 5 + 5*smoothstep(26, 52, vLL.y), west)` widens the feather toward the north, and `wy = smoothstep(0, 3 + 5*nw, north)` with `nw = 1 - smoothstep(8, 48, west)` rounds the corner — so the rectangular data boundary gradually melts into the sea instead of cutting a hard L-shape. East and south edges keep the previous range.
- Coastal shallows: new `shoreWeights()` runs a two-pass chamfer distance to land over the DEM grid (`sea = elev <= 0`), then stores `near * (0.68*near + 0.32*shallow)` (with `near = (1-d)^2`, `shallow = clamp(1 + min(0, elev)/220)` for depth tint) in the blue channel of the existing surface texture. The sea shader samples it through `uShore` / `uSeaUV` and adds `vec3(0.125, 0.108, 0.078) * nearLand` to `uSea`, bounded by a 3° coverage fade so far ocean stays the original teal. Coast outline is softened from alpha 0.50 to 0.32 (`[0.84, 0.92, 0.87]`) to suit the graded shallows.
- A/B acceptance (`q4_probe.py` 1280×800 three scenes, base V25.1 `df2abfb` vs candidate; `q5_compare.py`):
  - DPR1: overview mean 146.26→146.91, sharp 4855→4672; 关中 140.46→141.04, sharp 10516→10438; 华北 149.52→150.64, sharp 4020→3861. Dark/bright shares unchanged; all means within ±1.12 and sharpness ≥96% of baseline.
  - DPR1.5: overview 143.28→143.98, sharp 5419→5288; 关中 141.20→141.80, sharp 7169→7115; 华北 149.84→150.99, sharp 3218→3111. Same direction and magnitude.
  - Shore gain near the coast vs far ocean: overview +10.911 / +0.007, 关中 +19.418 / +0.376, 华北 +18.651 / +0.291 at DPR1; DPR1.5 +10.913 / +0.006, +19.324 / +0.375, +18.470 / +0.291. Positive warming is confined to coastal shallows; far sea is essentially unchanged.
  - NW edge peak column step: overview 1.648→0.737 (−55%) at DPR1, 1.085→0.512 (−53%) at DPR1.5 — the visible rectangular cliff is halved; after image shows the north-west landmass fading into ocean.
  - States unchanged and GL error 0: overview `base hiMix=1.00`; 关中 `full/patchFine=1.00/mask=1/need=21`; 华北 `fallback/patchFine=0.84/mask=0/need=23/outside=3`. Local QA 56/56; `node --check terrain3d.js` passes. Live QW/GH acceptance follows.

### V25.3 (2026-12-21) - Q6: screen-density contour fade in the terrain shader (terrain v80)
- ChatGPT Q6 review (`gpt_q6_reply.md`; patch `v25.3-q6-3f54a22.patch`, base `3f54a22`) applied to `terrain3d.js` and `index.html` only; `terrain3d.js?v=80`, while roam v80 / app v80 / style v79 stay unchanged. Graphics-only; no feature, data, DEM or palette change.
- Problem: in the distance the terrain contour lines are closer than a few CSS pixels and can no longer be resolved; with `aa = fwidth(g)*1.5 + 0.01` above 0.5 the darkened contour band smeared across the whole interval, producing fine grey-brown noise over the northern plateaus and basins at national-overview zoom.
- Fix: reuse the existing screen-space derivative, `float density = fwidth(g)`, keep `aa = density*1.5 + 0.01`, and fade the contour darkening with `line *= 1.0 - smoothstep(0.12, 0.40, density)` (100% at density ≤0.12, 50% at 0.26, 0 at ≥0.40). Close contour detail is preserved, while sub-pixel density contours fade continuously instead of aliasing into extra darkening. No new uniforms, texture samples, draw calls or dependencies.
- A/B acceptance (`q4_probe.py`, base V25.2 `3f54a22` vs candidate; `q6_metrics.py`, `q5_compare.py`):
  - DPR1: overview mean 146.91→149.78, sharp 4672→4760; 关中 141.04→142.78, sharp 10438→10600; 华北 150.64→152.23, sharp 3861→3852. DPR1.5: overview 143.98→146.39, sharp 5288→5538; 关中 141.80→142.78, sharp 7115→7163; 华北 150.99→151.95, sharp 3111→3105.
  - No pixel got darker: in overview 16.4% of pixels brightened by >2 luma levels and 0% darkened; close-ups 7.6–13.5% brightened, 0% darkened (DPR1.5). The bright-pixel share stays below 1% (no blow-out).
  - Targeted regional evidence: 内蒙古高原 high-frequency energy −29.7% (DPR1) / −16.9% (DPR1.5) with dense contours visibly fading; 新疆盆地 +3.57 luma, 青藏 +4.36, 喜马拉雅山缘 +4.00 at DPR1. East plain gain +0.02; far sea pixels byte-identical in both DPRs, and Q5 coast/NW-edge metrics are unchanged.
  - States unchanged and GL error 0: overview `base hiMix=1.00`; 关中 `full/patchFine=1.00/mask=1/need=21`; 华北 `fallback/patchFine=0.84/mask=0/need=23/outside=3`. `node --check terrain3d.js` passes. Live QW/GH acceptance follows.

### V25.4 (2026-12-21) - Q7: shadow-detail recovery in high mountains (terrain v81)
- ChatGPT Q7 review (`gpt_q7_reply.md`, retune `gpt_q7_r2_reply.md`, final feedback `gpt_q7_r2b_feedback_reply.md`; base `2340a81`) → only `terrain3d.js` and `index.html` changed; `terrain3d.js?v=81`, while roam v80 / app v80 / style v79 stay unchanged. Graphics-only; no change to data, DEM, rivers, territory colour or UI.
- Problem: after Q4–Q6, the shaded/back-lit slopes of the highest mountains still carried compressed near-black browns. Himalaya D55 (share of pixels with luma <55 in the local ROI) was 24.52% at DPR1 / 28.89% at DPR1.5; Tianshan 16.53% / 20.07%; Hengduan 16.39% / 21.89%.
- Fix (after the existing Q4 grading, before the Q5 edge fade): recover only already-dark, steep, high ground in the final graded colour:
  `float shadowY = dot(c, vec3(0.3333333));`
  `float shadowFill = steepG * smoothstep(100.0, 800.0, eHG) * (1.0 - smoothstep(0.18, 0.38, shadowY));`
  `c += shadowFill * vec3(0.021, 0.024, 0.026);`
  `steepG` is the existing steep-slope factor, `eHG` the existing high-elevation term (100–800 m ramp), and the luma gate is evaluated on the graded colour. Plateau flats, bright rock faces and open water are therefore left alone. No new uniforms, texture samples, draw calls or dependencies.
- Tuning trail: r1 used a pre-grading `smoothstep(1200,3200,eH)` / slope / luma gate — only 0.17% of overview pixels changed by >2 and ROI P05 rose just +0.67 (D55 unchanged), so it was rejected. r2 replaced it by the post-grading luma fill at strength `vec3(0.028, 0.032, 0.035)`; that reached the targets but lowered raw Laplacian to 91.7% (关中) / 94.1% (华北), so it was deemed slightly too strong. **Final r2b = 75% of r2**, the `vec3(0.021, 0.024, 0.026)` line above.
- A/B acceptance (`q4_probe.py`, `q7_metrics.py`, `q5_compare.py`; base V25.3 `2340a81` → r2b):
  - DPR1 mean/std/dark%(<40)/bright%(>230)/lap: overview 149.78/34.03/1.46/0.76/4759.88 → 150.07/33.18/0.81/0.76/4556.27; 关中 142.78/41.20/3.66/0.95/10599.73 → 143.38/39.80/2.11/0.95/9935.96; 华北 152.23/24.39/0.54/0.49/3852.41 → 152.35/23.89/0.28/0.49/3680.34. DPR1.5 overview 146.39/36.48/1.79/0.75/5537.52 → 146.78/35.47/1.03/0.75/5268.71; 关中 142.78/41.17/3.59/0.95/7162.72 → 143.39/39.78/2.08/0.95/6722.28; 华北 151.95/24.82/0.60/0.47/3104.85 → 152.08/24.30/0.32/0.47/2965.19. Brighter-than-bright clipping is unchanged; no whole-image pixel got darker by >2 luma levels.
  - Target ROIs at DPR1: Himalaya P05 30.33→36.67 (+6.33), D55 24.52→20.35% (−4.16 pt), D25 1.51→0.23%, P90 unchanged, tonal span retained 95.3%, high-frequency energy −4.1%; Tianshan P05 +6.00, D55 16.53→12.18% (−4.35 pt), span 95.5%, HF −3.2%; Hengduan P05 +6.33, D55 16.39→13.70% (−2.69 pt), span 96.3%, HF −2.9%. DPR1.5: Himalaya P05 +5.67, D55 −5.81 pt, span 95.7%, HF −4.3%; Tianshan P05 +6.00, D55 −5.29 pt; Hengduan P05 +6.00, D55 −3.87 pt. Bright tone P90 rises at most +0.67; the lowest-luma bins receive the fill and Y≥100 is essentially untouched.
  - Raw lap is the variance of the Laplacian response, so a pure contrast change scales it by contrast². Contrast-normalised detail retention N = (lap_after/lap_before)/(std_after/std_before)² is 100.69% overview / 100.45% 关中 / 99.58% 华北 at DPR1 and 100.65% / 100.52% / 99.63% at DPR1.5: the raw gap is explained by the intended tonal compression, not added blur. Raw-lap floors, span and local HF are still kept as guards.
  - Q5/Q6 regression: near-shore vs far-sea gain 0.0/0.0; NW peak-column step 0.737 (DPR1) / 0.512 (DPR1.5) unchanged from V25.3; eastern plain, far sea and Inner Mongolia contour HF unchanged; terrain states and `glerr=0` unchanged. Real app (1600×1000 WebGL, 秦 前221–前201): Qin territory tint over Qinling/Guanzhong/Sichuan mountains, 8 events / 6 people and map labels stay legible, no grey-purple wash; Guanzhong preset zooms in from 52.21→50.77→47.95→34.19→34.00 while LOD goes fallback→full and back to 86 via core→full→base, `glerr=0`, no page/console errors. Frame-pacing A/B with alternating order on the real app (overview base and full Guanzhong, RTX 5070 Laptop / ANGLE D3D11): median 3.3 ms and P95 3.4 ms in both variants, 0.0% regression, 2866–2882 rendered frames per run, `glerr=0`.
  - `node --check terrain3d.js` passes; `check.py` PASS (199 entities / 259 relations, unchanged); local QA 56/56. Live QW/GH acceptance follows.

### V25.5 (2026-12-21) - Q8: soften distant main-river highlights (terrain v82)
- ChatGPT Q8 review (`gpt_q8_reply.md`, final adjudication `gpt_q8_feedback_reply.md`; base `c666f52`) → only `terrain3d.js` and `index.html` changed; `terrain3d.js?v=82`, while roam v80 / app v80 / style v79 stay unchanged. Graphics-only; no change to data, DEM, river geometry, widths, global alpha, lakes, coast, terrain shader or UI.
- Problem: at national-overview scale the main rivers were pure-white screen-space lines (`RGB=1,1,1`). High-contrast pixels averaged luma 246–247, about 83–91 levels above the surrounding land, so the Yellow River loop and north-east water network competed visually with capital, people and territory markers. Near views were already fine.
- Fix (only in the wide-line river drawing block): keep `riverAlpha`, widths and all lower-order/tributary settings unchanged; fade the main-river source colour only with camera distance 45→84 from pure white to a slightly cool soft white (RGB8 ≈ 235/244/249 at ≥84): `const riverFar = Math.max(0, Math.min(1, (camera.dist - 45) / 39));` and pass `[1 - 0.080 * riverFar, 1 - 0.045 * riverFar, 1 - 0.025 * riverFar, riverAlpha(camera.dist, 0.75, 0.68)]`. No GLSL change, no new uniform, draw call, buffer, texture or dependency; native fallback path untouched.
- First candidate passed unchanged — no tuning round and no conservative fallback. Acceptance evidence (`q4_probe.py` + `q8_metrics.py` at DPR1 and DPR1.5; before `shots/q7-r2b-after{,-dpr15}`, after `shots/q8-after{,-dpr15}`; full logs `_probe/q8_metrics_dpr1.txt`, `q8_metrics_dpr15.txt`):
  - Fixed-mask (`min(R,G,B)>225` in Before) mean luma drop: DPR1 NE 246.92→235.21 (drop 11.72), Yellow 247.21→235.69 (11.52), Yangtze 246.33→234.76 (11.58); DPR1.5 11.72 / 11.47 / 11.66. All within the 5–13 target, cross-DPR max difference 0.08.
  - River legibility: W200 kept 100% / 100% / 99.6% at DPR1 and 100% / 100% / 99.2% at DPR1.5 (target ≥75%); luma-above-215 on the original bright pixels 100% in all cases; river contrast to local median kept 87.2% / 86.2% / 87.1% at DPR1 and 87.1% / 86.2% / 87.2% at DPR1.5 (target ≥80%). After bright-pixel mean RGB ≈ [228,237,240] instead of [246,248,245] — soft slightly cool white, not visibly cyan/blue, no new gaps or broken main channels.
  - River on/off isolation (`q8_isolation.py`, same deterministic state, screenshots `shots/q8-isolation{,-dpr15}`): with rivers switched off the candidate is **pixel-identical to V25.4 (max diff 0.00, 0 changed pixels)** at both DPRs. With rivers on, all changed pixels are exactly the main-river pixels: 5103 px at DPR1 (0.71% of frame), 11526 px at DPR1.5 (0.72%); outside the river mask max difference is 0.00. On visible bright river pixels the mean contrast above the river-off base is 82.98→73.07 (kept 88.1%) at DPR1 and 88.71→78.79 (88.8%) at DPR1.5; 0.000% of originally clear river pixels fall below contrast 10. Mean luma change on the river mask −9.91, range −12.67…−8.33.
  - Whole-frame overview at DPR1: mean 136.087→136.016 (Δ−0.071), std 29.978→29.759 (kept 99.27%), `dark<40` unchanged 0.556%, `bright>230` 0.3432→0.2803%, brighter-by->2 = 0.000%, darker-by->2 = 0.7145%. DPR1.5: mean −0.0711, std kept 99.29%, dark unchanged 0.687%, bright 0.3397→0.2632%, brighter>2 = 0%. No pixel got brighter; max darkening −12.67 on river lines only.
  - Raw Laplacian variance on the q4_probe overview ROI 4556.27→4301.31 (94.40%) at DPR1 and 5268.71→5080.13 (96.42%) at DPR1.5; ROI std kept 98.89% / 98.98%. This is the expected loss of very high-contrast thin white-line energy, not terrain blur: with rivers off the two versions are pixel-identical, and every changed pixel lies in the river mask (ChatGPT final adjudication accepted this evidence and covered the earlier 97%/99% guard lines).
  - `xian` full and `beijing` fallback close views are pixel-identical to V25.4 at both DPRs (maxAbsDiff 0.000; lap 9935.96 / 3680.34 at DPR1 and 6722.28 / 2965.19 at DPR1.5). Mountain ROI apparent changes in the ordinary frame occur only where rivers cross them; rivers-off controls are exactly 0, so Q4/Q5/Q6/Q7 output is intact. LOD states unchanged, `glerr=0`.
  - Real app at 1600×1000 WebGL (`shots/q8-business/`, same script as Q7): initial Warring States overview dist=86, all layers on, rivers now slightly soft ivory and still continuous; vs V25.4 default only 7285 px changed (0.455% frame), mean Δluma −0.0416, range −12.67…+1.00, zero brighter-by->2, shares brighter than 230 fall 0.188→0.087%. Qin 前221–前201 overview at dist=52.21 shows the intended partial transition with territory tint, labels, events and people legible; no cyan cast or grey wash. Guanzhong preset goes 52.21→50.75→47.92→40.72→36.49→34 (fallback→full→core→full), and return goes 34.62→53.92→75.49→86 (core→full→base); no jump at 45 or 84, `glerr=0`, page/console errors none. Returned overview differs from the old run only by 7422 px (0.464%), mean −0.0424, range −12.67…0. Near `dist=34` keeps original white rivers by design.
  - Performance (`q8_perf.py`, real app, A/B/BA, RTX 5070 Laptop ANGLE D3D11, overview-base and guanzhong-full): both variants median 3.3 ms / P95 3.4 ms, 0.0% change at both percentiles; 2867–2882 rendered frames per run, `glerr=0`, page errors 0.
  - `git diff --check` clean; `node --check terrain3d.js` passes; `check.py` PASS (199 entities / 259 relations unchanged); local QA **56/56 passed**. Live QW/GH acceptance follows.

### V25.6 (2026-12-21) - Q9: soften distant lake outlines (terrain v83)
- ChatGPT Q9 review (`gpt_q9_reply.md`, final adjudication `gpt_q9_feedback_reply.md`; base `4e41544`) -> only `terrain3d.js` and `index.html` changed; `terrain3d.js?v=83`, while roam v80 / app v80 / style v79 stay unchanged. Graphics-only; no changes to lake geometry/data, lake fill colour, shoreline RGB, 1px outline width, rivers, coast, terrain lighting, history data, UI or dependencies.
- Problem: after Q8 made distant main rivers soft white, the remaining bright-edged lake outlines became more noticeable. In the national overview, tiny lakes of only a few screen pixels were dominated by the fixed near-white outline (source RGB 230/245/245, alpha 0.50), especially the broken bright rims in the East China lake group, Taihu, the north-east small lakes and the long shoreline of Lake Balkhash. The lake fill itself and the geometry were fine.
- Fix: only the lake-outline alpha now relaxes by camera distance, using the same 45..84 transition as the Q8 river treatment; lake fill, outline RGB/width, coastline and every other layer are untouched:
  `const lakeFar = Math.max(0, Math.min(1, (camera.dist - 45) / 39));`
  `const lakeEdgeAlpha = 0.50 - 0.14 * lakeFar;`
  `if (lakeEdgeBuf && nLakeEdge) drawLines(lakeEdgeBuf, nLakeEdge, [230 / 255, 245 / 255, 245 / 255, lakeEdgeAlpha], 1);`
  So dist<=45 keeps alpha 0.50; 45<dist<84 interpolates (52.208 -> 0.474); dist>=84 uses 0.36. No GLSL change, no new uniform, buffer, draw call, texture or dependency.
- Acceptance: first candidate adopted unchanged (no tuning, no conservative fallback) after local deterministic probes, lake on/off and exact-edge isolation, real-app business captures, performance and full QA. Evidence: `shots/q9-after{,-dpr15}/`, `shots/q9-isolation{,-dpr15}/`, `shots/q9-business/`, `_probe/q9_metrics_dpr1.txt`, `q9_metrics_dpr15.txt`, `_probe/q9_isolation_run.txt`, `_probe/q9_perf.json`.
  - Fixed Before cool-bright edge mask `(B>R+4) && (Y>175)` on the 1280x558 overview, luminance drop in grey levels. DPR1: East China lake group 196.43->179.08 mean drop **+17.35** (n49, min13.33 max21.00), Taihu 188.99->174.78 **+14.21** (n26, min8.00 max21.00), NE lake 178.96->162.18 **+16.79** (n19, min16.67 max19.00), Balkhash 188.99->170.99 **+18.00** (n89, min12.67 max21.00). DPR1.5: East 191.56->174.00 **+17.57** (n73), Taihu 186.96->171.76 **+15.20** (n35), NE 179.82->162.88 **+16.94** (n24), Balkhash 183.57->166.10 **+17.48** (n141), min9.00 max21.00. All meet the 6-22 target; no pixel got brighter; after-mask counts drop (East 49->26 / 73->32, Taihu 26->12 /35->16, NE 19->1 /24->2, Balkhash 89->29 /141->21) because softened edges fall below the bright-edge threshold, not because lakes disappear.
  - Exact lake isolation (`_scripts/q9_isolation.py`, same deterministic overview, both DPRs, test-only route rewrite leaves project files untouched): **(a)** with `__LAYER.lakes=0`, baseline V25.5 vs candidate Q9 is **pixel-identical, max diff 0.000, 0 changed px** at both DPRs. **(b)** with lakes on, the >2 lake-influence mask is 3581 px (0.501% frame) at DPR1 and 7578 px (0.472%) at DPR1.5; candidate affected pixels 3581 / 7576. Outside the lake mask, pixels changing by >2 are **0** at both DPRs (max outside 1.00 rounding on 2 px). All real change is inside the lake mask; inside it 1520/3581 and 2421/7578 pixels change, all darker or equal (no brighter>2 anywhere). **(c)** with lake fill kept and only the `lakeEdgeBuf` draw disabled, baseline-noedge and candidate-noedge are **pixel-identical (max 0.000, 0 changed px)** at both DPRs, so the blue-green lake fill is untouched. Exact edge luminance contribution (`Y_on - Y_noedge > 15`): DPR1 base60.65 -> cand45.07, retained **74.3%** (n1496); DPR1.5 60.25 ->44.38, **73.7%** (n2378); per ROI 73.2-75.3%, close to theoretical 0.36/0.50=72%. Candidate per-edge-pixel gain min11.67/median44.67/max112 (DPR1) and min12.67/median44.83/max112 (DPR1.5): all still positive and visible, no zero/negative (no black/grey outline, no broken shoreline).
  - Global protection: q4_probe overview ROI DPR1 mean/std/dark%/bright%/lap: V25.5 149.92 / 32.81 / 0.81 / 0.62 / 4301.31 -> Q9 **149.87 / 32.76 / 0.81 / 0.61 / 4264.16** (mean -0.05, std kept 99.85%, raw lap kept **99.14%**); DPR1.5: 146.63 / 35.11 / 1.03 / 0.57 / 5080.13 -> **146.59 / 35.08 / 1.03 / 0.57 / 5049.44** (mean -0.04, std kept 99.91%, raw lap kept **99.40%**). Whole-frame overview DPR1 mean136.0162->135.9835 (-0.0327), std29.759->29.712 (kept99.84%), darker>2 0.2109%, brighter>2 0.0000%, min-29 max0, dark<40 0.5556% unchanged, dark<55 1.6416% unchanged, bright>230 0.2803->0.2785%. DPR1.5 mean134.1883->134.1648 (-0.0235), std30.396->30.364 (kept99.89%), darker>2 0.1488%, brighter>2 0.0000%, min-29 max0, dark<40 0.6870% unchanged, dark<55 2.0405% unchanged, bright>230 0.2632->0.2625%.
  - Close-view regression: `xian` full and `beijing` fallback remain pixel-identical to V25.5 at both DPRs (maxAbsDiff0.000, 0 px>0.5; lap 9935.96 / 3680.34 at DPR1 and 6722.28 / 2965.19 at DPR1.5). Q4/Q5/Q6/Q7/Q8 contributions are carried forward unchanged (rivers-off equality above).
  - Visual diagnostics (`shots/q9-after/crops/{east_lakes,taihu,ne_lake,balkhash}_before-left_after-right_4x.png`, left V25.5 right Q9, nearest-neighbour 4x plus loss maps x10; `shots/q9-after-dpr15/crops/`): small-lake outline is softer and less white while every lake remains clearly visible, with blue-green bodies dominant and no cyan fluorescence, black halo, broken ring or grey mud edge. The softened outlines sit naturally alongside Q8 soft-white rivers.
  - Real app at 1600x1000 WebGL via `q7_business.py` -> `shots/q9-business/` (exit0, pageerrors[] consoleerrors[], glerr0 on every sample): initial Warring States overview only **2252 px changed** (0.141% frame), meanΔY -0.01996, range -29.00..+0.67, darker>2 0.1336%, brighter>2 0%, bright>230 0.0867->0.0862%; lakes blend more cleanly, capital/event markers and terrain stay prominent. Return to overview `07`: 2133 px (0.128%), mean -0.0188, range -29.33..0, brighter>2 0, bright>230 0.0791->0.0789%, stable and glerr0. Qin overview recaptured with normal labels/territory/water; independent-session screenshot Px A/B is subject to animation timing so strict regression rests on same-state isolation and q4_probe. Guanzhong-final near view is pixel-identical to the old capture (0 changed px).
  - Performance `_scripts/q9_perf.py`, real app RTX5070 Laptop ANGLE D3D11 1600x1000, A/B/BA, overview-base and guanzhong-full, 2100 samples per run: baseline and Q9 both median **3.3 ms**, P95 **3.4 ms**, change **0.0% / 0.0%**; frames about 2869-2882 per run, glerr0, page errors0. No overhead.
  - `git diff --check` clean; `node --check terrain3d.js` passes; `check.py` PASS (199 entities / 259 relations, dangling0, etc.); local full QA **56/56 passed; failed []**. Live QW/GH acceptance follows.

### V25.7 (2026-12-21) - Q10: reduce offshore island halos (terrain v84)
- ChatGPT Q10 plan (`gpt_q10_reply.md`) and final adjudication (`gpt_q10_feedback_reply.md`; base `4b2f1d9` V25.6) -> only `terrain3d.js` and `index.html` changed; `terrain3d.js?v=84`, while roam v80 / app v80 / style v79 stay unchanged. Graphics-only sea-shader refinement; no data, lakes/rivers, terrain or interaction changes, no new texture, uniform, draw call, dependency or GLSL line count beyond one extra arithmetic line. First candidate frozen; conservative 0.68 fallback cancelled.
- Problem: tiny offshore islands (e.g. Ryukyu chain, east of Taiwan, Japan-sea islets) appear a few pixels wide, but the low-weight outer shallow-water brightening spreads a larger cyan glow around them, so at national overview distance they can read like scattered luminous dots. The bright band that hugs the mainland/island shore and the deep-sea base colour are both desirable and must stay. This refines Q5's existing shore shallow-water look rather than replacing it.
- Fix: keep the shore field and Q5 DEM-edge `coverage` intact; reshape only the low-weight sea brightening contribution in `terrain3d.js` sea shader:
  `float shore = texture2D(uShore, uv).b;`
  `float nearLand = shore * mix(0.50, 1.0, smoothstep(0.0, 0.55, shore)) * coverage;`
  Weights 0 stay zero; weights >=0.55 keep 100%; lower weights get a minimum 0.50 retention factor (e.g. shore weight 0.1 keeps about54%, 0.2 about65%, 0.3 about78%, 0.4 about91%). The result is then multiplied by the original distance-edge coverage. No far-sea, near-shore strong-band, surrounding land, map labels or geometry were touched.
- Fixed-Before sea-colour proxy ROI (`q10_metrics.py`, same deterministic 1280x558 overview at DPR1/DPR1.5). Mean luminance drop (grey levels): DPR1 Ryukyu n1199 119.57->117.93 **+1.644** (p05 +1.333 p95 +2.000 min +1.000 max +2.333); Taiwan-east n513 119.45->117.81 **+1.645**; Japan-sea n450 119.21->117.56 **+1.650**. DPR1.5 n2682/1145/1009: 119.60->117.95 **+1.647**, 119.45->117.79 **+1.654**, 119.23->117.59 **+1.649**; all max +2.333. All are inside the 1.0-2.3 target band; cross-DPR difference at most **0.009** (target <=0.35); max per-pixel drop2.333 (target <=3); no pixel brighter by >0.5 or >1; zero brighter>0 in every target ROI. Far-sea control (1150,350,1250,500) is unique RGB (68,141,132) before and after at both DPRs, maxAbsDiff0.000 changed0px.
- Global whole-frame guard: DPR1 mean135.9835->135.9046 (delta **-0.0788**, guard -0.25..0), std29.712->29.759 (kept **100.16%**, +0.16% <=0.5%), raw Laplacian variance on q4_probe overview ROI4264.16->4264.15 (kept **100.00%**); DPR1.5 mean134.1648->134.0860 (-0.0788), std30.364->30.405 (kept **100.13%**), raw lap5049.44->5049.43 (100.00%). Whole pixel dY range **-2.333..0.000** both DPRs; darker>0.5 5.7946% / 5.8031%, darker>1 3.3039% / 3.3027%, darker>2 0.1544% / 0.1410%, brighter>0.5/1/2 all **0.0000%** at both DPRs; dark<40 0.5556% / 0.6870% unchanged, dark<55 1.6416% / 2.0405% unchanged, bright>230 0.2785% / 0.2625% unchanged. No added overexposure; no mountain/land/close-up contrast regression (only sea shallow tone changes).
- Sea-shallow isolation (`_scripts/q10_isolation.py` overview and `_scripts/q10_scene_isolation.py` overview/xian/beijing; baseline HEAD:terrain3d.js V25.6 vs working-tree candidate, both DPRs, deterministic states, glerr0/pageerrors[]; test-only Playwright response changes `vec3 c = uSea + ... * nearLand;` to `vec3 c = uSea;` and never edits project files). With the sea shallow term off, baseline C and candidate D are **pixel-identical: max0.000, changed0px** in all six scene/DPR pairs. Define M = baseline shallow brightening contribution >0. For overview DPR1/1.5, M=70236px (9.83% frame) /157913px; xian M=71995/162092px; beijing M=105087/236320px. Candidate normal-vs-baseline changes occur **strictly inside M**: outside M max diff0.000, >0px count0, >0.5 count0 in every scene/DPR; on every pixel where baseline normal==baseline shallow-off, candidate difference is exactly0. Thus terrain, land interior, inland rivers/lakes, mountains and all Q4-Q9 non-sea drawing are preserved; all xian/beijing changes are exclusively sea shallow tone.
- Contribution retention clarification: `Y_on - Y_nosea` is the shallow brightening contribution. Overview DPR1 mean contribution7.032->6.231, so ratio-of-means overall shallow brightening retained **88.6%** (candidate/average-baseline); the mean per-pixel retention ratio is **72.5%** (median73.9%), which describes how strongly the low-weight fringe responds. DPR1.5 ratio-of-means6.282/7.084=**88.7%** (mean ratio72.6%). Per scene ratio-of-means: xian8.034/8.792=91.4%, beijing7.074/7.890=89.7%. Response by baseline contribution: [0.25,0.5) mean retention9.4%, [0.5,1)50.2%, [1,2)68.2%, [2,4)58.2%, [4,8)68.9%, [8,16)92.3%, >=16 **100.0%** (DPR1). Strong hugging-shore light stays fully, only low-weight diffuse halo is trimmed.
- Visual (`shots/q10-after{,-dpr15}/overview-AB.png`, top V25.6 bottom Q10; crops `<roi>_before-left_after-right_orig.png`, `_4x.png`, `<roi>_loss-positive-x40_4x.png` for ryukyu/taiwan_east/japan_sea; Bohai guard `beijing_bohai_before-left_after-right_2x.png` and loss map): at 4x the outer cyan halo around Ryukyu/Taiwan-east/Japan-sea islets is a little tighter/softer, islands remain clearly visible and are not hard dark dots; overview looks slightly cleaner; loss maps are rings/crescents over the outer low-weight halo, not the island body or bright hugging-shore band. Bohai/Yellow Sea at Beijing close view still has natural continuous multi-tone shallow water and bright near-shore band, no new black ring, seam, stair-step band or fluorescence. `beijing_box (670,280,905,410)`: changed>0.5 8181/30550px=26.78%, mean deltaY-1.347, range-2.333..-0.333, all inside sea-shallow M per isolation.
- Real app `_scripts/q7_business.py ... shots/q10-business/` exit0 at1600x1000 WebGL: initial Warring States overview dist86, Qin overview dist52.208, Guanzhong-full dist34 zoom-in/out, return to overview all glerr0/pageerrors[]/consoleerrors[]; screenshots01/03/05/07, zoom sequences. Visual: East China Sea/Bohai still natural, Taiwan/Ryukyu islets visible, domain tint/labels/controls unaffected. Compared with prior q9-business same filenames: qin03 changed106322px mean deltaY-0.07097 range-2.333..0 brighter>0.5=0; final05 changed37133px mean-0.02267 range-2.333..0 brighter0; back07 changed62802px mean-0.04118 range-2.333..0 brighter0. Initial01 differs by57563px mean-0.03716 range-2.333..+1.0, 13px brighter>0.5 by <=+1 from independent-session animation timing; same-state probes/isolation above are the exact pixel evidence.
- Performance `_scripts/q10_perf.py` real app RTX5070 Laptop ANGLE D3D11 1600x1000 A/B/BA overview-base + guanzhong-full each2100 samples: baseline/Q10 both median **3.3ms**, P95 **3.4ms**, change **0.0% / 0.0%**; glerr0, pageerrors0. No measurable overhead from the extra sea fragment arithmetic.
- Static/local QA: `git diff --check` clean; `node --check terrain3d.js` passes; `check.py` PASS (199 entities / 259 relations unchanged); local full QA **56/56 passed; failed []** (`_probe/qa_local_v257.txt`). Live QW/GH acceptance follows.

### V25.8 (2026-12-21) - Q11: improve close-range river label legibility (style v80)
- Follow ChatGPT Q11 proposal (`_probe/gpt_q11_reply.md`) after V25.7/Q10 went live. Scope: only the existing close-range blue river-name labels (`.roam-labels .lb-r`, visible when camera distance <=48): in the Guanzhong real-app view, pale sky-blue text over pale green plains or textured mountains (e.g. 长江, 淮河, 沂河, 嘉陵江) had little luminance separation from its background. CSS-only refinement; no WebGL, geometry, label count/placement, naming, data or interaction changes.
- Change: `.roam-labels .lb-r` colour `#7fa8c9` -> `#a8d2ed` and text-shadow gains a compact dark outline `0 0 1px rgba(12, 31, 37, .95)` in front of the retained original soft shadow `0 1px 3px rgba(0, 0, 0, .85)`. Font size stays 10px, letter spacing 1px, font family/weight, position and `dist<=48` visibility logic unchanged. Only `style.css` (this selector) and `index.html` (`style.css?v=79` -> `v=80`) changed; terrain3d.js?v=84, roam3d.js?v=80, app.js?v=80 remain. No new asset, markup or script.
- Same-state real-app isolation (`_scripts/q11_labels.py`, Playwright Edge at 1600x1000 CSS viewport, DPR1 and DPR1.5; `shots/q11-isolation/` and `shots/q11-isolation-dpr15/`, metrics in `metrics.json`; logs `_probe/q11_labels_run.txt`): A = working tree V25.8 CSS, B = test-time stylesheet override restoring the old V25.7 declarations, C = `.lb-r{visibility:hidden}`, W/K = white/black no-shadow glyph masks. No project file is altered by the test. At 秦→关中 final state (`dist 34, stage full, fine 1.00, glerr 0, pageerrors [], consoleerrors []`) 14 `.lb-r` elements were display-visible, all at identical DOM x/y/w/h/typography between old and candidate (0 invariance violations). 3 labels with zero/near-zero captured glyph pixels (2 fully under another UI layer, 1 tiny clipped sliver) were excluded from core statistics; 11 valid labels (850/1683 core pixels at DPR1/1.5) all improved.
- Main-measured readability (glyph coverage alpha>=0.55 from W/K; core luminance Y=mean RGB; contrast = mean |Y_label - Y_hidden| over the same glyph core, DPR1 / DPR1.5): 长江 Y160.38→190.92 (+30.54) / 161.43→191.80 (+30.37), contrast **7.59→26.81 (+19.22)** / 7.92→26.52 (+18.60); 淮河 Y157.65→188.96 (+31.31) / 157.80→187.97 (+30.18), contrast **7.77→34.76 (+26.99)** / 7.90→34.25 (+26.35); 沂河 Y156.43→185.34 (+28.92) / 159.61→190.82 (+31.21), contrast 7.44→31.63 (+24.18) / 6.72→37.16 (+30.45); 嘉陵江 Y159.73→193.10 (+33.37) / 160.51→193.86 (+33.35), contrast 11.29→33.10 (+21.81) / 11.34→33.99 (+22.65). Four-label weighted core gain **+31.58 / +31.60**, each ≥+28.9; 长江/淮河 contrast gain +19.2/+27.0 far above required +8. All 11 valid labels improved contrast (DPR1 delta +15.46..+31.08; DPR1.5 all positive, min +12.98); overall weighted core mean Y154.80→185.72 (DPR1) /156.34→187.24 (DPR1.5), max after193.86 ≤215, no neon over-bright. Both 长江/淮河 now clearly readable in real app view; old→new crops `shots/q11-isolation{,-dpr15}/crops/<name>_dpr1|dpr15_old-left_new-right{,_4x}.png`.
- Shadow containment: allowed area = union of all visible river label DOM rects expanded 8 CSS px. Outside it, A/B maximum channel difference ≤1 (DPR1 98 pixels at exactly1, none >1; DPR1.5 321 at1, none >1), i.e. rounding only, 0 real changes. Inside allowed area 3912/8883 pixels changed. Candidate screenshot repeat B2 vs B max diff0.000; old-hidden C_old vs candidate-hidden C max diff0.000. Whole real-app same-state frame: DPR1 mean92.9033→92.9199 (+0.01665), std60.313→60.335 (+0.0359%), raw lap5339.75→5356.83 (+0.3197%); DPR1.5 mean93.9410→93.9493 (+0.00828), std60.433→60.45 (+0.0267%), raw lap2290.66→2306.48 (+0.6906%). Overview (dist86) and Qin overview (dist~52.21) had 0 visible `.lb-r` labels in both states; only close-range view is touched. Minor local Laplacian increase is the intended sharper glyph edges, while whole-frame detail changes stay <1%.
- WebGL zero-regression: `q4_probe.py` V25.8 outputs `shots/q11-webgl{,-dpr15}/`; overview/xian/beijing at DPR1 and DPR1.5 are pixel-identical to Q10 baseline `shots/q10-after{,-dpr15}/` (max diff0 for all six, shapes1280x558x4 /1920x837x4). Only `style.css` and its cache ref changed; terrain/river/lake/shallow/contour shaders and data untouched.
- Real app (`_scripts/q7_business.py` extended with optional DPR arg, `http://127.0.0.1:8125/`, 1600x1000 CSS viewport, DPR1 `shots/q11-business/` and DPR1.5 `shots/q11-business-dpr15/`; logs `_probe/q11_business_dpr1.txt`, `q11_business_dpr15.txt`, both exit0): initial overview, Qin overview, Guanzhong zoom/full and back-to-overview all glerr0, pageerrors[] and consoleerrors[]; labels normal, no clipped/overlapping layout, no neon halo or heavy black stroke/blur clump at normal size or 4x crops; Chinese rivers stay distinguishable from gold cities and tan mountains. Candidate final screenshots `.../05-qin-guanzhong-final.png`.
- Performance (`_scripts/q11_perf.py`: same real-app A/B/BA frame-pacing bench, DPR1 1600x1000, overview-base + guanzhong-full, each run2100 samples; `_probe/q11_perf.json`, `q11_perf_run.txt` exit0): baseline and candidate both median **3.3ms**, P95 **3.4ms**, median change **0.0%**, P95 change **0.0%** in both scenarios; glerr0, pageerrors0. Extra CSS shadow has no measurable frame cost here.
- Validation: `git diff --check` clean; `node --check terrain3d.js` unchanged/pass; `check.py` PASS (199 entities / 259 relations); local full QA **56/56 passed; failed []** (`_probe/qa_local_v258.txt`). Live QW/GH acceptance follows.

### V25.9 (2026-12-21) - Q12: improve mountain label legibility over relief (style v81)
- Follow the advisor's Q12 proposal (`_probe/gpt_q12_reply.md`) and final adjudication (`_probe/gpt_q12_feedback_reply.md`): the existing warm-grey mountain names (`.roam-labels .lb-m`, visible at camera distance <=62) were too faint over textured relief. CSS-only refinement of the mountain labels only; no WebGL, font family, font size (10px), letter spacing (1px), geometry, positions, visibility rule, label count, naming, data or interaction changes.
- Change: `.roam-labels .lb-m` colour `#c9b98f` -> `#e4d5af`, with a compact dark-brown shadow `0 0 1px rgba(45,30,17,.95)` in front of the retained original soft shadow `0 1px 3px rgba(0,0,0,.85)`; the explicit serif stack remains LXGW WenKai first. Only `style.css` (this selector) and `index.html` (`style.css?v=80` -> `v=81`) changed; terrain3d.js?v=84, roam3d.js?v=80, app.js?v=80 remain unchanged. No new asset, markup or script.
- Same-state real-app isolation (`_scripts/q12_labels.py`, Playwright Edge 1600x1000 CSS viewport, DPR1 and DPR1.5; Qin overview at `dist 52.208, stage fallback, fine .99, himix 1.00` and Guanzhong at `dist 34, stage full, fine 1.00, himix 1.00`, glerr 0, pageerrors []): A = test-only inline CSS restoring old colour/shadow, B = V25.9 candidate, C = hidden glyphs, W/K = white/black no-shadow glyph masks; alpha = |W-K|/255, core alpha>=0.55, all 7 visible mountain names in Qin overview (祁连 横断 长白山 南岭 阴山 武夷 太行) and all 5 in Guanzhong (祁连 阴山 横断 秦岭 太行) had >=30 core pixels at both DPRs. 0 geometry/typography violations; other label styles (`.lb-r`, `.lb-c`, `.lb-cap`) identical; overview at dist86 has 0 visible mountain names. Outside the union of visible label rects expanded 8 CSS px, A/B maximum channel difference is exactly **0** in both scenes and both DPRs (inside allowed area 1575/1093 changed pixels at DPR1, 3515/2445 at DPR1.5). DPR1 B repeat and hidden old-vs-candidate repeats are identical; a few DPR1.5 repeated captures showed frame-wide 1-level raster jitter (occasionally up to 9 levels) outside labels, while same-state A/B stayed 0 outside allowed areas.
- Main measurements (core luminance Y=mean RGB; contrast = mean |Y_label - Y_hidden| on same core; old -> new): DPR1 Qin overview 7 labels / 307 core px: Y154.97->172.03 (**+17.06**), weighted contrast 24.74->38.75 (**+14.01**), 7/7 improved, min +7.25, weak-contrast(<10) core share 47.56%->17.59%. DPR1 Guanzhong 5 labels / 203 px: Y155.18->171.86 (**+16.68**), contrast 24.13->34.86 (**+10.73**), 4/5 improved, weak share 46.80%->26.60%. DPR1.5 Qin overview 7 labels / 791 px: Y161.71->181.47 (**+19.76**), contrast 25.28->42.20 (**+16.92**), 7/7 improved, min +11.79, weak 39.82%->8.34%. DPR1.5 Guanzhong 5 labels / 565 px: Y159.90->179.62 (**+19.72**), contrast 25.83->40.75 (**+14.92**), 5/5 improved, min +2.28, weak 47.08%->9.38%. All 24 observations combined: Y159.34->178.31 (**+18.97**), contrast 25.23->40.39 (**+15.16**), 23/24 improved.
- Target gains: 阴山 +13.00/+13.45 dC +10.27/+8.41 at DPR1 and +18.01/+17.98 dC +17.11/+16.50 at DPR1.5; 太行 +15.59/+14.86 dC +13.46/+13.37 and +18.28/+18.65 dC +16.33/+18.50; 长白山 +15.89 dC +14.92 at DPR1 and +20.10 dC +19.71 at DPR1.5. Low-contrast core share for 阴山/太行/长白山 falls substantially in both DPRs; after-Y remains 157.17..178.34 (DPR1 Qin), 161.10..177.57 (DPR1 Guanzhong) and <=187.53 elsewhere, below the gold city marker priority. At 4x the mountain names read as restrained warm ivory glyphs with clearer strokes, no neon, bloom or thick black outline; full-frame captures remain natural.
- **Known trade-off (not hidden):** in DPR1 Guanzhong only, 秦岭 Y162.70->177.41 (+14.71) but its mean absolute luminance contrast to the same bright/snowy background fell **13.72->9.45 (-4.28)**, with weak-contrast core share 37.14%->68.57%; some strokes blend into the bright relief at DPR1. This single regression is inside the pre-agreed -5 guard and is the only negative contrast observation of 24; at DPR1.5 the same label improves (contrast +2.28, 53.7%->37.0% weak) and all five Guanzhong labels improve. After review the first candidate was frozen and no global fallback was applied; do not claim every mountain label improved at every DPR. Crops: `shots/q12-isolation{,-dpr15}/{qin-overview,guanzhong}/crops/`; summary `_probe/q12_summary.txt`.
- WebGL zero-regression: `shots/q12-webgl{,-dpr15}/` compared with Q10 `shots/q10-after{,-dpr15}/`; overview/xian/beijing at both DPRs are pixel-identical (max diff 0, 0 changed px for all six). Real app `_scripts/q7_business.py` (optional DPR arg, both DPRs, `shots/q12-business{,-dpr15}/`, logs `_probe/q12_business_dpr1.txt`, `q12_business_dpr15.txt`, exit0): overview/Qin/zoom/full/back all glerr0, pageerrors[] and consoleerrors[]; mountain/river/city labels render normally, no overlap or layout violations; candidate final `05-qin-guanzhong-final.png`.
- Performance (`_scripts/q12_perf.py`, real-app ABBA, overview-base + qin-overview + guanzhong-full, two runs each, median of runs; `_probe/q12_perf.json`, exit0 on correct CSS baseline): baseline and V25.9 both median **3.3 ms**, P95 **3.4 ms**, change **0.0% / 0.0%** in all three scenarios; glerr0, pageerrors0. Evidence correction: the inherited `q11_perf.py` benchmark had mistakenly loaded `HEAD:terrain3d.js` as its "baseline stylesheet"; the corrected `_scripts/q11_perf_corrected.py` (baseline `HEAD^:style.css` V25.7 vs `HEAD:style.css` V25.8, `_probe/q11_perf_corrected.json`) re-measured Q11 at the same **3.3 ms / 3.4 ms, 0.0% change**, so V25.8's published timing conclusion stands while the original harness is recorded as flawed. Q12 uses the corrected `base_css = HEAD:style.css` versus working-tree CSS.
- Validation: `git diff --check` clean; `python check.py` PASS (199 entities / 259 relations); local full QA **56/56 passed; failed []** (`_probe/qa_local_q12.txt`). Live QW/GH acceptance follows.

### V25.10 (2026-12-21) - Q13: improve place-marker contrast over pale terrain (roam v81)
- Advisor Q13 proposal `_probe/gpt_q13_reply.md`, measured feedback `_probe/q13_feedback_prompt.txt`, and final adjudication `_probe/gpt_q13_feedback_reply.md` (**A / freeze the first candidate `[0.27, 0.66, 0.58]`; no conservative-tier trial, no threshold change**). The existing small teal place markers were too pale on light-green plains/territory tints: in Qin/Guanzhong the V25.9 target dots were only about 8–10 luminance levels from the ground, roughly half the red event marker's contrast. This is a restrained visual-readability refinement, not a new feature and not a data/interaction change.
- Change: `roam3d.js:624` place marker base colour `[0.32, 0.72, 0.62]` -> **`[0.27, 0.66, 0.58]`** (RGB8 about 69/168/148, base mean luminance 141.1 -> 128.4, theoretical centre highlight 177.5 -> 168.9); `index.html` `roam3d.js?v=80` -> `v=81`. Only those two files. Terrain/rivers/lakes/shallow water/contours are untouched; marker size (8px), `core * 0.32` highlight structure, alpha, GLSL/uniforms/buffers/draw counts, projection, clipping, click paths, labels, gold person `[0.83,0.64,0.31]`, red event `[0.78,0.37,0.32]`, capitals and relation halos are unchanged. No new asset, markup, script, data or CSS.
- Same-state real-app isolation: `_scripts/q13_isolation.py`, Playwright Edge with the actual app (local 8125), 1600x1000 CSS viewport at DPR1 and DPR1.5, scenes overview (`dist 86, base`), Qin overview (`dist 52.208, fallback, fine .99`) and Guanzhong (`dist 34, full, fine 1.00`); at each scene five captures A=old normal, B=new normal, C=new colour with places hidden, C_old=old colour hidden, D=new normal repeated. Place colour/hide was injected only in test memory; the project working tree itself differed by exactly the RGB constant and cache ref above. Captures/`markers.json`: `shots/q13-isolation{,-dpr15}/{overview,qin-overview,guanzhong}/`; raw metrics `_probe/q13_metrics_full.json`, aggregated diagnostics `_probe/q13_analysis.txt` and `_probe/q13_metrics_run.txt` (`_scripts/q13_metrics.py`). Six groups: glerr0, pageerrors[], consoleerrors[], relcount0, nplaces26 per scene, marker totals 74 (overview) / 40 (Qin, Guanzhong), `caps=1`, renderer WebGL. DPR1: D-vs-B max0 and C_old-vs-C max0 in all three; DPR1.5 overview/Qin also both 0; DPR1.5 Guanzhong D-vs-B max0 but C_old-vs-C showed the same kind of few-level browser raster jitter seen in Q12 (max9, old-hidden capture only), so we do **not** claim all six hidden pairs pixel-identical. Normal A/B outside `Mplace = max(|A-C|,|B-C|)>2`: **0 pixels change by >2 levels** at all six groups (maximum1, only a few anti-aliased fringe pixels); >0.5 luminance changes are just 0.058–0.068% of each frame. Whole-frame mean delta -0.0050..-0.0058, std relative -0.006..-0.010%, raw Laplacian relative +0.003..+0.008%. Geometry/buffer state same, and only the place base RGB differs in the committed JS.
- Per-place measurement: the contribution mask is `max|A-C|>20`, contrast is mean absolute luminance difference `|Y_label-Y_hidden|` on that mask (outer ring = 1.5<r<=3.2 CSS px; centre r<=1.5; RGB distance is mean Euclidean RGB distance to hidden; weak = share of pixels with contrast <8). Exactly **48 non-overlapping visible observations per DPR** (22 other observations overlap persons/events/other places and are kept only as diagnostics, not counted in the main acceptance). Background groups use hidden-frame median Y in each 14x14 CSS-px ROI: dark <100, mid100–145, pale >=145.
- DPR1 targets (Guanzhong): 朝歌 l24 full contrast **8.75 -> 14.98 (+6.23)**, outer **10.73 -> 22.45 (+11.72)**, outer weak16.0->0%, RGB distance50.61->55.28 (+9.2%); 睢阳 l25 full **8.03 -> 14.04 (+6.01)**, outer **9.44 -> 20.68 (+11.24)**, weak23.08->3.85%, RGB48.83->53.09 (+8.7%); 临淄 l17 full **8.31 -> 14.21 (+5.90)**, outer **9.39 -> 21.03 (+11.64)**, weak16.0->0%, RGB49.37->53.71 (+8.8%). DPR1.5 l24 full7.89->13.57 (+5.68), outer10.22->21.55 (+11.33), RGB+9.1%; l25 full7.62->13.25 (+5.62), outer9.37->20.77 (+11.40), RGB+8.8%; l17 full7.47->13.03 (+5.56), outer8.82->19.85 (+11.03), RGB+8.7%; the outer gains agree across DPRs within 0.39/0.16/0.61 levels. Pale-background points gain a more saturated teal rim; four-times crops `shots/q13-isolation{,-dpr15}/{overview,qin-overview,guanzhong}/crops/<id>_<name>_dpr1|dpr15_old-left_new-right{,_4x}.png` are left old / right new. At native size the change is intentionally restrained, not a new halo or glow.
- Broader result and honest trade-offs (do not claim every point/depth improved): DPR1 48 non-overlaps = dark1 / mid4 / pale43. Pale43: outer contrast mean15.02->25.78 (**+10.76**, median outer delta +11.54 overall), full mean11.46->17.32 (+5.86), full/outer RGB ratio109.25%/112.26%, outer weak mean13.3%->1.8%, full weak40.1%->27.3%. DPR1.5 48 = dark1 / mid3 / pale44: pale outer mean14.66->25.02 (+10.36), full10.56->15.84 (+5.28), RGB ratios109.1%/111.95%, outer weak13.9%->1.7%, full weak44.7%->33.2%. DPR1 outer contrast deltas range -6.61..+11.88 (median +11.54), full -5.92..+7.96 (median +6.01); DPR1.5 outer -7.83..+11.72 (median +11.28), full -5.80..+6.92 (median +5.59). **Local decreases:** the only dark-background non-overlap sample is 台湾 l13 in overview (bgY56.3 DPR1 /58.8 DPR1.5): full contrast52.56->46.64 (-5.92) /47.74->41.94 (-5.80), outer64.33->57.72 (-6.61) /59.99->52.16 (-7.83), full RGB distance114.0->105.8 (92.82%) /105.2->97.4 (92.62%), still well above the visibility floor. DPR1 mid group includes 成都 l8 in Qin overview (bg116.7): full39.47->36.07 (-3.41), outer46.93->43.59 (-3.35), RGB96.8->91.3 (94.3%), still contrast>15; the other DPR1 mid points average full15.46->18.70, RGB102.7%. In DPR1.5 l8 classified pale and its result is in the raw JSON. The smallest positive outer gains were 台湾 in Qin overview +3.50 and 洛阳 l3 in Guanzhong +0.61 (DPR1), and l22 +2.16, l24 in Qin overview +0.84, 洛阳 +3.07 (DPR1.5). These local trade-offs were explicitly reviewed and accepted because the target pale-ground gains and aggregate improvement are large, RGB/visibility guards pass, and the deep-background independent sample is only one place.
- **Known cost:** the centre highlight becomes softer/darker in the three pale targets: centre luminance contrast falls by about 6–9 levels at both DPRs (朝歌14.38->8.29 /14.27->6.87; 睢阳17.28->9.50 /14.90->7.42; 临淄16.67->8.00 /15.91->7.82) and centre RGB distance also dips slightly. The highlight structure remains visible and the full-dot contrast/RGB distance both improve, but this is a real trade-off, not zero-cost. All 48 non-overlap points: original clear full contrast >=25 places (台湾 overview52.56->46.64 /47.74->41.94, 成都39.47->36.07, 台湾 Qin overview33.38->35.27 /26.52->29.27, 洛阳25.28->25.16) remain >=25.16 and far above the 15 floor, no clear dot vanished. Per-pixel luminance is only darkened, global minimum -13.0 levels (within the 15 guard), maximum about0 (rounding <=+0.33). Whole-place RGB distance retention minimum92.82% /92.62%, deep-background guard >=85% passes; only 台湾 overview and DPR1 成都 fell below95% RGB, all other non-overlap samples were >=95% or improved. Do not write “all places improved”, “all backgrounds/contrast improved”, “centre highlight unchanged” or “zero visual cost”.
- Pure-terrain WebGL zero regression: `_scripts/q4_probe.py` output `shots/q13-webgl{,-dpr15}/`; overview, xian, beijing are pixel-identical to Q12 baseline `shots/q12-webgl{,-dpr15}/` at both DPRs (max diff0, 0 changed px all six; logs `_probe/q13_webgl_dpr1.txt`, `q13_webgl_dpr15.txt`). Real-app flows `_scripts/q7_business.py` at both DPRs (`shots/q13-business{,-dpr15}/`, logs `_probe/q13_business_dpr1.log`, `q13_business_dpr15.log`, both exit0): overview -> 秦 -> Guanzhong zoom/full -> back all glerr0, pageerrors[], consoleerrors[]; place dots render normally, no clipping/overlap or layout change. Final real-app capture `shots/q13-business/05-qin-guanzhong-final.png` (DPR1).
- Performance with the proper JS baseline (`_scripts/q13_perf.py`, `_probe/q13_perf.json`, `q13_perf_run.txt`, exit0): real app Edge, overview-base / Qin overview / Guanzhong-full, ABBA ordering two runs each, 2100 samples per run (guanzhong 2098–2100), baseline fulfilled from `HEAD:roam3d.js` (V25.9) and candidate from the working-tree `roam3d.js` (V25.10). All 12 runs glerr0/pageerrors0. Overview and Qin: baseline median-of-runs **3.3ms**, P95 **3.45ms**; candidate **3.3ms / 3.4ms** (median change0.0%, P95 -1.45%). Guanzhong-full: both **3.3ms / 3.4ms**, changes0.0%/0.0%. No measurable frame-pacing cost. Evidence correction from Q12 retained: the old inherited `q11_perf.py` had mistakenly used `HEAD:terrain3d.js` as a CSS baseline; corrected Q11 result is in `_probe/q11_perf_corrected.json`, Q12/Q13 use the correct HEAD asset baseline.
- Validation: `git diff --check` clean; `node --check roam3d.js` pass; `check.py` PASS (199 entities / 259 relations); local full QA **56/56 passed; failed []** (`_probe/qa_local_v2510.txt`). Live QW/GH acceptance follows.

### V25.11 (2026-12-21) - Q15: prevent map disclaimer overlap (style v82)
- Revised after the withdrawn Q14 experiment (not released): the real flat 1600x1000 desktop roaming map had the historical-boundary disclaimer `.map-note` centered over the lower-right dynasty thumbnails. Baseline DOM measurement: disclaimer at x 672.84..927.16, y 844..862 (254.33x18); `#roam-strip` at x 780..1588, y 811..858 (808x47), overlapping 147.16x14 = 2060.3 CSS px2, i.e. 42.56% of the disclaimer box covered and 57.87% of its width. White/black glyph isolation confirmed the visible damage: baseline retention of unobscured glyph alpha was 55.42%, 55.65%, 56.23% at DPR1 (overview, Qin overview, Guanzhong full) and 54.37%, 54.61%, 54.73% at DPR1.5; 50.9%..53.6% of core glyph pixels were obscured.
- Fix: one desktop-only rule in `style.css` immediately after `.map-note` (`@media (min-width: 1200px) { .map-note { left: 242px; right: calc(52% + 24px); transform: none; width: fit-content; max-width: none; margin-inline: auto; } }`), plus `style.css?v=81` -> `?v=82` in `index.html`. No DOM, JavaScript, WebGL/GLSL, wording, color, font, background, z-index, button or data changes. The existing disclaimer is moved into the free lower-map band between the left-side panels and right-side thumbnails; mobile, narrow-screen, projector and immersive visibility rules are retained.
- Real Edge geometry at 1600x1000, DPR1 and DPR1.5, all four states (default, Qin overview, Guanzhong, back to overview): candidate disclaimer x 365.83..620.16, y 844..862, one line, text/typography computed identical; strip and all 14 buttons retain identical rectangles. Intersections with dynasty strip container, every strip button, left legend and link-card are all **0 px2**; baseline covered 42.56% of the note. Breakpoint matrix: widths 1200, 1280, 1366, 1600, 1920 all single-line with zero container overlap (`_scripts/q15_geometry.py`, `_probe/q15_candidate_geometry.json`); <=1199 original rule unchanged; 767 px and below hidden as before. Existing visibility verified in normal (block at x365.83), projector (`display:none`), immersive (block at x365.83, still clear of strip at x780) and after Esc (`_scripts/q15_modes.py`, `_probe/q15_modes.txt`). One visible DOM map label at overview and all labels encountered in Qin/Guanzhong had zero intersection with the new disclaimer (`_scripts/q15_label_overlap.py`, `_probe/q15_label_overlap.json`).
- Same-state white/black disclaimer-glyph isolation (`_scripts/q15_isolation.py`, real app + test-only inline style overrides via route interception, never shipped; `_scripts/q15_summary.py`, `_probe/q15_summary_results.json`): candidate retention **100.00%** and obscured-core **0.00%** in all six baseline scenes/DPRs. DPR1: visible/free glyph-alpha sums 936.1/936.1, 930.1/930.1, 919.3/919.3; DPR1.5: 1633.2/1633.2, 1626.5/1626.5, 1605.5/1605.5. Hidden-note and repeat captures were identical at DPR1; DPR1.5 repeats showed only a few 0..1-level raster pixels. Candidate `glerr 0`, `pageerrors []`, `consoleErrors []`.
- Byte-level regression guards: `_scripts/q4_probe.py` overview/xian/beijing captures at both DPR1 and DPR1.5 are SHA-256 identical to the V25.10 baseline captures (files identical, glerr0; `_probe/q15_webgl_dpr15.txt`); only the style sheet changed. Dynamic business run on the local worktree (`q7_business.py`, both DPRs, exit0): default -> Qin -> Guanzhong -> back to overview still works with no console/page errors.
- Performance (`_scripts/q15_perf.py`, real-app ABBA, overview-base + Qin overview + Guanzhong-full, two runs each, median of runs; `_probe/q15_perf.json`): real HEAD CSS as baseline vs working-tree candidate CSS; all 12 runs glerr0/pageerror0. Both variants median **3.3 ms**, P95 **3.4 ms**, change **0.0% / 0.0%** in all three scenarios (2100 samples per run, Guanzhong candidate 2098). No measurable frame-pacing cost.
- Pixel-diff caveat: fresh-layout same-resolution comparisons are exact outside the disclaimer rectangles at DPR1 (0 pixels changed); at DPR1.5 Chromium produces sparse LCD-subpixel colour fringes on the bottom timeline/footer glyphs (max 57 in one channel, 2076 pixels) even though DOM rects and computed typography of footer/timeline/ticks/bands/event row/sliders/strip are all exactly equal between baseline and candidate. With `.map-note` hidden, baseline and candidate captures are almost identical (DPR1 exact, DPR1.5 max 3 levels on 313 pixels); no geometry, content, text or rendering-layer change beyond the disclaimer move was found. Runtime style toggling was not used for the final evidence because it itself caused transient DPR1.5 screenshot noise.
- Validation: `git diff --check` clean; data self-check PASS (199 entities / 259 relations); local full QA **56/56 passed; failed []** (`_probe/qa_local_v2510.txt`); live QW/GH acceptance recorded in the development log.
