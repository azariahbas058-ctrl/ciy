# 华夏星河 · AI 历史文化知识图谱站点（源码仓库）

这是已上线站点 **https://cvqw4q9l.qwenwork.host/** 的完整发布源码。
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
