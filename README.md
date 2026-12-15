# 华夏星河 · AI 历史文化知识图谱站点（源码仓库）

这是已上线站点 **https://cvqw4q9l.qwenwork.host/** 的完整发布源码。
纯静态：原生 HTML/CSS/JS + WebGL1，无构建、无框架、无后端，`data.js`/`territories.js`/`hydro.js` 为数据层。

> 本仓库开放给任何人与任何 AI 工具协作修改。改动流程见下文。

## 目录结构

```
index.html      三个视图：关联图谱 / 时空漫游(3D) / AI 对话
style.css       暗底古籍风 + 年代带视觉令牌（visual.js 同步）
app.js          状态/hash路由/抽屉/时间轴/AI问答（含模型设置）
qa.js           本地图谱检索问答引擎（意图分支 a–i）
data.js         169 实体 / 259 关系 / 朝代 / 事件别名（出典级 source、note 存疑标注）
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

1. **改动约定**：改前先跑 `check.py`（数据完整性自检）与 `outputs/huaxia-upgrade/tests/`
   下的 `data.test.js`（17 项）、`qa.test.js`（35 项，需把 data.js/qa.js 同步到 tests 目录）。
2. **数据红线**：实体必须带篇名级 `source`；存疑内容进 `note`，不塞 `desc`；
   不得编造年份/坐标（坐标须落在 15–55N / 70–140E）；演义传说须注明出处性质。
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
