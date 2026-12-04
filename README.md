# SkyRoam 云游

> 足不出户，云游全世界。

SkyRoam 是一个**纯前端、无后端**的云游站点：主站是一颗低多边形卡通三维地球，全球景点以真实经纬度落在球面上；点击景点会经过统一的「时空穿越」过渡，进入该景点的独立网页场景（WebGL 场景、3DGS 实景、视频或任意交互网页），以全屏 iframe 承载。未探索区域被厚重云雾笼罩；到访景点后按所在省份整块驱散迷雾，并在边界叠加金色描边，不使用圆形光晕。大陆带地貌配色与起伏，叠加国境线与中国省级行政区划。

![type](https://img.shields.io/badge/前端-纯静态-5fd0c7) ![three](https://img.shields.io/badge/three.js-0.187-0b1b2b)

## 快速开始

要求 Node.js ≥ 20。

```bash
npm install
npm run dev        # 启动开发服务器（首次会自动下载地理数据并烘焙网格）
npm run build      # 生成静态站点到 dist/
npm run preview    # 本地预览构建产物
npm test           # 单元测试（几何 / 层级聚合 / 搜索 / 清单生成）
npm run validate   # 场景资源门禁：字段、入口、绝对路径、许可证、README 一致性
```

部署到子路径时设置 `BASE_PATH`，例如：

```bash
BASE_PATH=/SkyRoam/ npm run build
```

调试参数（仅用于本地排查）：`?intro=off` 跳过开场直接落到中国视角；`?fog=off` 关闭迷雾。

站点运行时**不请求任何外部服务**：three.js 运行时已拷贝到 `public/scenes/_shared/vendor/`，地理数据与遮罩均在本地生成。

## 目录与存储分层

```
SkyRoam/
├─ index.html                     # 主站入口
├─ src/                           # 主站运行时（地球、迷雾、标记、搜索、门户）
│  ├─ globe/                      # 地球/大陆/大气/迷雾/标记/相机
│  ├─ data/                       # 契约、加载、层级树搜索、球面数学
│  ├─ portal/                     # iframe 门户与 ready/exit 协议
│  ├─ transition/                 # 穿越特效
│  └─ ui/                         # 搜索、黑洞环选择器、HUD
├─ public/
│  ├─ data/                       # 构建产物：清单、地理网格、迷雾遮罩与云图、国家名录
│  └─ scenes/
│     ├─ _shared/                 # 场景公共套件：scene-kit.js、scene.css、three 运行时
│     └─ {continent}/{country}/{province}/{city}/{scene-id}/
│        ├─ meta.json             # 场景唯一注册入口（人工维护）
│        ├─ index.html            # 场景入口，纯静态、免构建
│        ├─ thumb.svg             # 统一风格缩略图
│        └─ ...                   # 场景自有资源（贴图、.ply、视频等）
├─ data-src/                      # 仅构建期使用的 Natural Earth 源数据
├─ scripts/                       # 清单生成、几何烘焙、遮罩、校验、资源准备
└─ docs/                          # 规格与接入指南
```

**分层原则**

- 场景按「洲 / 国家 / 省 / 市 / 场景 slug」五级落盘，一个文件夹即一个完整资源边界，可整体搬移、替换或删除。
- 入口固定为文件夹内的 `index.html`；主站只通过 iframe 加载入口，不解析场景内部结构。
- 官方示例场景固定的五级深度允许使用相对路径引用 `_shared`；三方独立场景不强制目录深度。
- 超过 20MB 的资源（3DGS、视频）建议放在对象存储，通过 `meta.json` 的 `assets.baseUrl` 外链，仓库内只保留元数据与承载页。
- `public/` 内**禁止**以 `/` 开头的绝对路径（`npm run validate` 会拦截），否则子路径部署会 404。
- `public/data/` 下的 `scenes.json`、`geo/*.bin`、`geo/land-color.png`、`geo/relief.png`、`fog/*.png`、`admin/regions.json`、`admin/region-polygons.json` 均为构建产物，由 `npm run dev/build` 自动重新生成，请勿手改。

## 支持的景点

当前收录 8 个官方示例场景，全部为程序化 WebGL、零外部模型文件；覆盖 `亚洲 > 中国 > 省 > 市` 四级索引。

| 景点 | id | 地区（洲/国/省/市） | 类型 | 入口 | 来源 / 作者 | 许可 |
| --- | --- | --- | --- | --- | --- | --- |
| 故宫 · 紫禁城 | `forbidden-city` | 亚洲 / 中国 / 北京市 / 东城区 | WebGL | `scenes/asia/china/beijing/dongcheng/forbidden-city/index.html` | 程序化生成 / SkyRoam Team | CC-BY-4.0 |
| 八达岭长城 | `great-wall` | 亚洲 / 中国 / 北京市 / 延庆区 | WebGL | `scenes/asia/china/beijing/yanqing/great-wall/index.html` | 程序化生成 / SkyRoam Team | CC-BY-4.0 |
| 东方明珠 | `oriental-pearl` | 亚洲 / 中国 / 上海市 / 浦东新区 | WebGL | `scenes/asia/china/shanghai/pudong/oriental-pearl/index.html` | 程序化生成 / SkyRoam Team | CC-BY-4.0 |
| 桂林山水 | `guilin` | 亚洲 / 中国 / 广西 / 桂林市 / 阳朔县 | WebGL | `scenes/asia/china/guangxi/guilin/guilin/index.html` | 程序化生成 / SkyRoam Team | CC-BY-4.0 |
| 布达拉宫 | `potala-palace` | 亚洲 / 中国 / 西藏 / 拉萨市 / 城关区 | WebGL | `scenes/asia/china/tibet/lhasa/potala-palace/index.html` | 程序化生成 / SkyRoam Team | CC-BY-4.0 |
| 西湖 | `west-lake` | 亚洲 / 中国 / 浙江省 / 杭州市 / 西湖区 | WebGL | `scenes/asia/china/zhejiang/hangzhou/west-lake/index.html` | 程序化生成 / SkyRoam Team | CC-BY-4.0 |
| 黄山 | `huangshan` | 亚洲 / 中国 / 安徽省 / 黄山市 / 黄山区 | WebGL | `scenes/asia/china/anhui/huangshan/huangshan/index.html` | 程序化生成 / SkyRoam Team | CC-BY-4.0 |
| 兵马俑 | `terracotta-army` | 亚洲 / 中国 / 陕西省 / 西安市 / 临潼区 | WebGL | `scenes/asia/china/shaanxi/xian/terracotta-army/index.html` | 程序化生成 / SkyRoam Team | CC-BY-4.0 |

> 所有示例场景均为风格化演绎，并非对真实景点的精确复原。

### 场景来源与第三方数据

- 示例场景：程序化几何与 Canvas 贴图，由 SkyRoam Team 在仓库内生成，无外部模型/图片依赖，许可 CC-BY-4.0。
- 3DGS 实景：契约已支持（`type: "3dgs"`），首版不内置 splat 渲染器；接入方在场景文件夹内自带承载页与渲染库，或外链资源（见 `docs/SCENE_GUIDE.md`）。
- 视频 / 交互网页：同样以 `index.html` 承载，契约见接入指南。
- 全球地理底图：Natural Earth 110m `land` 与 `admin_0_countries`，公共领域（Public Domain），用于大陆几何、世界其他国界与国家级遮罩。
- 中国行政区划：阿里云 DataV 省级行政区边界（含台湾省与南海诸岛），构建期下载并离线打包；中国国界与省界均使用该数据，避免 Natural Earth 与我国标准地图冲突。
- 地形起伏底图：`three-globe` 示例 `earth-topology`（MIT），用于地貌配色与 bump map。
- three.js：MIT License，运行时副本位于 `public/scenes/_shared/vendor/`。

## 使用体验

- **开场**：深空中地球被拉近，镜头聚焦中国，云雾退散，光点逐一亮起。
- **浏览**：拖拽旋转、滚轮 / 双指缩放；POI 按相机高度在洲 → 国 → 省 → 市 → 点位之间自动聚合。
- **搜索**：支持中文、英文、拼音全拼与首字母（如 `长城`、`bj`、`gugong`）；无景点国家会飞抵并提示「尚未探索」。
- **穿越**：点击点位飞近后进入场景；同一位置多个景点会弹出「黑洞环」选择器。
- **返回**：Esc 或左上角返回按钮，逆向穿越回到进入前的镜头位姿。
- **探索记录**：到访景点写入 `localStorage`（`skyroam:v1:visited`），刷新保留；HUD 可重置。
- **深链**：`#/scene/forbidden-city` 可直接打开对应场景。
- **降级**：WebGL 不可用时自动展示静态景点列表，可直接打开场景。

## 接入新场景

1. 在 `public/scenes/{洲}/{国}/{省}/{市}/{scene-id}/` 新建文件夹。
2. 编写 `meta.json`（契约见 `docs/SCENE_GUIDE.md`）与 `index.html`，可选 `thumb.svg`。
3. 运行 `npm run manifest` 重新生成清单，`npm run validate` 检查合规。
4. 在 README 的景点表中登记该场景。
5. 提交 PR，附带资源来源、作者与许可证信息。

`meta.json` 是唯一注册入口；`npm run validate` 会校验必填字段、入口文件、坐标、许可证、绝对路径以及 README 与场景的一致性。

## 技术要点

- **大陆几何与地貌**：Natural Earth GeoJSON 在构建期完成环展开、反经线处理、南极钳制、≤1.5° 细分与三角化，并做共享边一致细分；生成 UV、地貌配色贴图与起伏贴图，运行时由 `MeshStandardMaterial` 的 map + bumpMap 呈现山地、荒漠、冰盖等层次。
- **国境与行政区划**：世界其他国界来自 Natural Earth；中国国界与省界来自 DataV 权威省级边界（含台湾省与南海诸岛）。地图只展示到省一级，不再绘制市级边界。
- **分层迷雾**：未探索/无 POI 区域使用更厚重的云层遮挡；到访后按 `admin.province` 解析出 DataV 的省级**矢量多边形**，在运行时绘制 4096×2048 羽化遮罩（R8 纹理）并叠加金色省界，整省驱散迷雾，配合 1.2s 渐显动画。形状与省界来自同一份矢量数据，不会出现低分辨率 ID 贴图的锯齿或错位；近距离仍保留约 0.82–1.0 的雾层。国家级退雾已关闭，探索完全由省级遮罩驱动；云层为构建期三维噪声烘焙的双通道云图。
- **标记与聚合**：DOM 标记；城市级及以上使用缩略图圆章 + 名称 + 数量徽标，点位层显示景点缩略图与常显名称；相机距离决定洲/国/省/市/点位层级，叶子层屏幕合并兜底。
- **层级 LOD 聚合**：以清单中的行政区树为唯一层级来源，相机距离决定展示层级，叶子层再做屏幕空间合并兜底，旋转时不抖动。
- **单 iframe 门户**：复用同一个 iframe，宿主 overlay 提供返回按钮与错误态；场景通过 `postMessage` 上报 `ready` / `exit`；打开期间暂停主站渲染与时钟，关闭时置 `about:blank` 释放 WebGL 上下文。
- **纯静态与子路径部署**：所有资源使用相对路径 / `BASE_URL` 解析，`BASE_PATH` 可构建到任意子路径。

## 浏览器支持

桌面最新版 Chrome / Edge / Firefox / Safari；移动端支持触摸拖拽与双指缩放（建议 iOS Safari 16+、Android Chrome 110+）。若 WebGL 不可用或上下文丢失，站点自动切换为静态景点列表。

## 已知限制

- 3DGS 在线渲染器与视频播放器模板尚未内置（契约与目录规范已就绪）。
- 行政区索引的深度取决于场景元数据：目前省/市节点来自已收录场景；无景点的国家可被搜索到并提示「尚未探索」。
- 示例场景为风格化程序化场景，不追求地理与建筑精确度；地貌配色与起伏为风格化演绎。
- **地图仅作旅行示意**：中国国界与省级边界采用 DataV 数据（含台湾省与南海诸岛），世界其他国界来自 Natural Earth；不作为标准地图、导航或出版用途。
- 地图只展示到省一级；景点仍保留城市/区县层级用于索引、搜索与面包屑。
- 中大西洋、太平洋岛屿等无场景区域的迷雾不会被点亮，这是产品设定。

## 文档

- [`docs/SPEC.md`](docs/SPEC.md)：产品与技术规格。
- [`docs/SCENE_GUIDE.md`](docs/SCENE_GUIDE.md)：场景制作、三方接入、3DGS / 视频规范与 PR 验收清单。
