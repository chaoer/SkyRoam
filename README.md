# SkyRoam 云游

> 足不出户，云游全世界。

SkyRoam 是一个**纯前端、无后端**的云游站点：主站是一颗低多边形卡通三维地球，全球景点以真实经纬度落在球面上；点击景点会经过统一的「时空穿越」过渡，进入该景点的独立网页场景（WebGL 场景、3DGS 实景、视频或任意交互网页），以全屏 iframe 承载。未探索区域被厚重云雾笼罩；到访景点后按所在省份整块驱散迷雾，并在边界叠加金色描边，不使用圆形光晕。大陆带地貌配色与起伏，叠加国境线与中国省级行政区划。

![type](https://img.shields.io/badge/前端-纯静态-5fd0c7) ![three](https://img.shields.io/badge/three.js-0.187-0b1b2b) [![在线访问](https://img.shields.io/badge/在线访问-chaoer.github.io%2FSkyRoam-5fd0c7)](https://chaoer.github.io/SkyRoam/)

## 先看一段

![SkyRoam 云游 · 在云端，畅游黄鹤楼](docs/media/skyroam-preview.gif)

▶ [在 YouTube 观看完整宣传片（71s，1080p）](https://youtu.be/Bt2KvrbIWEE)

首页 → 滚轮放大 → 三景点并列 → 黄鹤楼飞览 → 返回散雾点亮，再接敦煌、西湖、清明上河图。

> 上图为自动播放的片段预览；完整版托管在 YouTube，仓库内不再存放视频文件。宣传片由本地 dev 服务录制，旁白与配乐为合成音轨。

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

## 部署

站点为纯静态产物，仓库已配置 [GitHub Actions 自动发布](.github/workflows/deploy.yml)：推送到 `main` 后自动执行 `npm ci → npm run validate → npm run build`，并把 `dist/` 发布到 GitHub Pages。

- 线上地址：<https://chaoer.github.io/SkyRoam/>
- 首次部署需在仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**；之后每次推送 `main` 自动更新，也可在 Actions 页手动 `Run workflow`。
- 构建使用 vite 默认的相对 base（`./`），无需为 `/SkyRoam/` 子路径做特殊处理，换自定义域名或改仓库名时同样适用。

手动产出一份可放在任意子路径的静态包时，也可以显式指定 `BASE_PATH`：

```bash
BASE_PATH=/SkyRoam/ npm run build   # 产物输出到 dist/
npm run preview                      # 本地预览
```

除 Pages 外，`dist/` 可直接上传到任意静态托管（对象存储、Nginx、Netlify 等），无服务端依赖。

调试参数（仅用于本地排查）：`?intro=off` 跳过开场直接落到中国视角；`?fog=off` 关闭迷雾；`?sheet=1` 启动后直接打开目的地目录。

主站运行时**不请求任何外部服务**：three.js 运行时已拷贝到 `public/scenes/_shared/vendor/`，地理数据与遮罩均在本地生成。3DGS / 嵌入场景会按 `meta.json` 的 `assets.baseUrl` 或页面声明加载外部数据（见「场景来源与第三方数据」）。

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
- 场景目录固定的五级深度允许使用相对路径引用 `_shared`；三方独立场景不强制目录深度。
- 超过 20MB 的资源（3DGS、视频）建议放在对象存储或 Hugging Face，通过 `meta.json` 的 `assets.baseUrl` 外链，仓库内只保留元数据与承载页。
- `public/` 内**禁止**以 `/` 开头的绝对路径（`npm run validate` 会拦截），否则子路径部署会 404。
- `public/data/` 下的 `scenes.json`、`geo/*.bin`、`geo/land-color.png`、`geo/relief.png`、`fog/*.png`、`admin/regions.json`、`admin/region-polygons.json` 均为构建产物，由 `npm run dev/build` 自动重新生成，请勿手改。

## 支持的景点

当前收录 13 个接入场景：西湖、黄鹤楼与华为武汉研究所为可交互 WebGL 数字孪生/园区复刻场景；苏州博物馆·片石假山、莫高窟·藻井星河与清明上河·汴京为程序化生成的 WebGL 漫游场景；小西天悬塑为 3DGS 高斯泼溅实景；应县木塔、天坛祈年殿为摄影测量网格；华山为 SuperSplat 社区 3DGS 嵌入；清明上河·汴河为手卷式入口，点「穿越」在新标签页打开原作者的公开体验；清明上河图·武汉与千里江山图为 p5.js 程序绘制的交互长卷，可自动播放并逐道工序绘制，也可拖动进度条或点击工序回看。覆盖 `亚洲 > 中国 > 省 > 市` 索引。

| 景点 | id | 地区（洲/国/省/市） | 类型 | 入口 | 来源 / 作者 | 许可 |
| --- | --- | --- | --- | --- | --- | --- |
| 西湖 | `west-lake` | 亚洲 / 中国 / 浙江省 / 杭州市 / 西湖区 | WebGL | `scenes/asia/china/zhejiang/hangzhou/west-lake/index.html` | 场景提供者 / chaoer | CC-BY-4.0 |
| 黄鹤楼 | `yellow-crane-tower` | 亚洲 / 中国 / 湖北省 / 武汉市 / 武昌区 | WebGL | `scenes/asia/china/hubei/wuhan/yellow-crane-tower/index.html` | 场景提供者 / chaoer | CC-BY-4.0 |
| 华为武汉研究所 | `huawei-wuhan-yanjiusuo` | 亚洲 / 中国 / 湖北省 / 武汉市 / 江夏区 | WebGL | `scenes/asia/china/hubei/wuhan/huawei-wuhan-yanjiusuo/index.html` | 场景提供者 / chaoer | CC-BY-4.0 |
| 清明上河图·武汉 | `qingming-wuhan` | 亚洲 / 中国 / 湖北省 / 武汉市 / 武昌区 | HTML | `scenes/asia/china/hubei/wuhan/qingming-wuhan/index.html` | ALIGN / Yang Ruofeng | MIT |
| 千里江山图 | `qianli-jiangshan` | 亚洲 / 中国 / 北京市 / 北京市 / 东城区 | HTML | `scenes/asia/china/beijing/beijing/qianli-jiangshan/index.html` | ALIGN / Yang Ruofeng | MIT |
| 苏州博物馆·片石假山 | `suzhou-museum` | 亚洲 / 中国 / 江苏省 / 苏州市 / 姑苏区 | WebGL | `scenes/asia/china/jiangsu/suzhou/suzhou-museum/index.html` | 场景提供者 / chaoer | CC-BY-4.0 |
| 莫高窟·藻井星河 | `mogaoku` | 亚洲 / 中国 / 甘肃省 / 酒泉市 / 敦煌市 | WebGL | `scenes/asia/china/gansu/jiuquan/mogaoku/index.html` | 场景提供者 / chaoer | CC-BY-4.0 |
| 清明上河·汴京 | `qingming-bianjing` | 亚洲 / 中国 / 河南省 / 开封市 / 龙亭区 | WebGL | `scenes/asia/china/henan/kaifeng/qingming-bianjing/index.html` | SilentFleetKK（经授权收录） | 未声明 |
| 清明上河·汴河 | `qingming-riverside` | 亚洲 / 中国 / 河南省 / 开封市 / 鼓楼区 | HTML | `scenes/asia/china/henan/kaifeng/qingming-riverside/index.html` | 场景提供者 / chaoer | CC-BY-4.0 |
| 小西天悬塑 | `xiaoxitian` | 亚洲 / 中国 / 山西省 / 临汾市 / 隰县 | 3DGS | `scenes/asia/china/shanxi/linfen/xiaoxitian/index.html` | FUNES.WORLD（CC BY-NC 4.0） | CC-BY-NC-4.0 |
| 应县木塔 | `shijia-pagoda` | 亚洲 / 中国 / 山西省 / 朔州市 / 应县 | WebGL | `scenes/asia/china/shanxi/shuozhou/shijia-pagoda/index.html` | FUNES.WORLD（CC BY-NC 4.0） | CC-BY-NC-4.0 |
| 天坛祈年殿 | `hall-of-prayer` | 亚洲 / 中国 / 北京市 / 北京市 / 东城区 | WebGL | `scenes/asia/china/beijing/beijing/hall-of-prayer/index.html` | FUNES.WORLD（CC BY-NC 4.0） | CC-BY-NC-4.0 |
| 华山 | `huashan` | 亚洲 / 中国 / 陕西省 / 渭南市 / 华阴市 | 3DGS | `scenes/asia/china/shaanxi/weinan/huashan/index.html` | SuperSplat 社区（作者未标注） | 未声明 |

> 十三个接入场景中，程序化场景为风格化数字孪生/演绎，3DGS 与摄影测量网格为真实扫描数据，均非精确复原。清明上河图·武汉与千里江山图为程序生成的长卷，当前保留自动播放、镜头展卷与工序回看；不提供 WebM 录制/导出入口。苏州博物馆·片石假山、莫高窟·藻井星河、清明上河·汴河与华为武汉研究所由场景提供者 chaoer 提供；清明上河·汴京为经授权收录的第三方作品；小西天悬塑、应县木塔、天坛祈年殿数据来自 FUNES.WORLD，华山场景来自 SuperSplat 社区。
>
> 如原作者认为本仓库的收录或展示方式存在侵权，请联系删除，我们会及时处理。

### 场景来源与第三方数据

- 西湖：场景提供者 chaoer；单文件 HTML，three.js r128 / Tailwind / Lucide 已本地 vendor 到场景目录（各自许可见 `vendor/`），运行时无外部请求。
- 黄鹤楼：场景提供者 chaoer；自带本地 three.js r160 与全部静态资源，运行时无外部依赖。
- 华为武汉研究所：由场景提供者 chaoer 提供（场景代码 CC-BY-4.0）；A/B 区建筑轮廓来自 OpenStreetMap contributors（ODbL），three.js r147（MIT）随页面本地 vendor，运行时无外部请求。该场景为建筑体量研究与可视化练习，**非官方模型，与华为公司无关**；建模时参考过公开卫星影像做体量与位置描摹，但成品不含任何第三方底图或影像切片，仓库与站点均未附带卫星截图。
- 清明上河图·武汉、千里江山图：取自 [ALIGN 项目](https://github.com/wanshuiyin/ALIGN-Agentic-Loop-Image-GeneratioN) 的 `examples/qingming-wuhan` 与 `examples/qianli-process`（MIT，作者 Yang Ruofeng）；p5.js 1.9.4（LGPL-2.1）已本地 vendor 到各自场景目录；Ma Shan Zheng 笔触字体已按实际用字切分为本地 woff2 子集（`scenes/_shared/vendor/msz/`，SIL OFL-1.1），运行时无外部请求；页面打开即自动播放，当前版本保留镜头展卷与工序回看，不提供 WebM 录制/导出功能。
- 苏州博物馆·片石假山、莫高窟·藻井星河：由场景提供者 chaoer 提供（CC-BY-4.0）；原页经 jsDelivr 引入的 three.js 0.160.0（MIT）已本地化到 `scenes/_shared/vendor/three-0.160/`，运行时无外部请求。
- 清明上河·汴京：取自 [SilentFleetKK/qingming-bianjing](https://github.com/SilentFleetKK/qingming-bianjing) 的 `opus-5.5/qingming-bianjing.html`（作者未声明许可证，经项目方授权收录）；three.js 0.160.0 与字体随页面本地 vendor，运行时无外部请求；已移除页面内的分享卡片、canonical 外链、站外社交元信息与截图保存按钮。
- 清明上河·汴河：本场景仅为一页手卷式入口，点「穿越」在新标签页打开 [xianxie6/qingming-riverside](https://xianxie6.github.io/qingming-riverside/) 的公开演示；未复制、修改或再分发其任何代码与素材，页面与文案为本项目原创（CC-BY-4.0）。该仓库 LICENSE 明确暂未授予复制、修改、再分发许可，本场景不作商业用途；如原作者有异议将立即移除。后续持续跟踪该仓库的许可证变化，若获得授权可再评估更深度的接入方式。
- **3DGS 与摄影测量网格**：小西天悬塑来自 [FUNES.WORLD 3DGS Cultural Heritage Collection](https://huggingface.co/datasets/FUNESWORLD/3dgs-cultural-heritage)（`.sog`，约 84MB，托管于 Hugging Face）；应县木塔与天坛祈年殿来自 FUNES.WORLD 实体页的 OBJ/USDZ 下载，构建期离线转为 GLB（meshopt + WebP），仓库只保留压缩后的 GLB 与海报；三者许可均为 CC BY-NC 4.0（仅限非商业使用），详见各场景 `meta.json` 的 `license` 字段。
- **华山**：以 iframe 嵌入 [SuperSplat](https://superspl.at/scene/a4826a74) 社区分享的官方查看器，未复制或再分发点云数据；页面作者未标注，场景标记为 `preview`，若原作者有异议将立即移除。
- **3DGS 查看器**：双后端。Spark（`@sparkjsdev/spark`，MIT）默认用于 `.spz` / `.ply` / `.splat` / `.ksplat`，支持 `paged` 流式；SuperSplat Viewer（MIT）作为 `.sog` 的原生解码器与回退。两者均本地 vendor 到 `public/scenes/_shared/vendor/`，按需动态加载；场景页可用 `engine` 或 `?engine=` 覆盖。外链点云只解析一次 Hugging Face 签名 CDN 地址，随后用 3–4 路 8MB Range 分块下载并回退单连接，避免每个分块反复打 HF resolver 触发 429；结果写入 Cache Storage，二次进入直接命中（`?nocache=1` 可跳过）。`hf-mirror.com` 没有浏览器 CORS；仓库提供 `workers/hf-proxy.js`（Cloudflare Worker），429 时自动切到代理（先 hf-mirror、再 HF），部署后填 `HF_PROXY_DEFAULT` 或用 `?proxy=` 覆盖。
- 视频 / 交互网页：同样以 `index.html` 承载，契约见接入指南。
- 全球地理底图：Natural Earth 110m `land` 与 `admin_0_countries`，公共领域（Public Domain），用于大陆几何、世界其他国界与国家级遮罩。
- 中国行政区划：阿里云 DataV 省级行政区边界（含台湾省与南海诸岛），构建期下载并离线打包；中国国界与省界均使用该数据，避免 Natural Earth 与我国标准地图冲突。
- 地形起伏底图：`three-globe` 示例 `earth-topology`（MIT），用于地貌配色与 bump map。
- three.js：MIT License，运行时副本位于 `public/scenes/_shared/vendor/`。

## 使用体验

- **开场**：深空中地球被拉近，整颗星球完整入画，镜头穿过云雾聚焦中国，光点逐一亮起；首次进入某省的场景时该省永久散雾。
- **浏览**：拖拽旋转、滚轮 / 双指缩放；POI 按相机高度在洲 → 国 → 省 → 市 → 点位之间自动聚合。到了点位层，同一城市内相距 20km 以内的景点合并为一个多点簇；更远的景点在屏幕上足够分开时单独显示为 POI，若缩略卡仍会叠在一起则先合并，放大后再分开。
- **目的地目录**：底部「发现目的地」打开场景画廊，4 列卡片展示所属省市、场景类型与到访状态，点击即穿越；Esc 或点击遮罩关闭。
- **搜索**：支持中文、英文、拼音全拼与首字母（如 `西湖`、`xihu`、`hhl`）；无景点国家会飞抵并提示「尚未探索」。
- **穿越**：点击点位飞近后进入场景；同一城市内相距 20km 以内（或屏幕上仍挤在一起）的多个景点会弹出「黑洞环」选择器，每张卡片的文字标记下方带一枚黑洞环，点击即坠入。穿越是约 0.9s 的过场动画；动画播完后宿主遮罩立即退场，由**场景自己的加载页**接管，宿主只保留返回按钮与标题。场景仍通过 `ready` / `progress` / `exit` 与宿主握手：`progress` / `ready` 用于生命周期与错误回退，15s 未 load 才进入错误态。
- **返回**：点击左上角返回按钮，逆向穿越回到进入前的镜头位姿。Esc 交给场景自行处理（部分场景用 Esc 退出漫步/面板）。
- **探索记录**：到访景点写入 `localStorage`（`skyroam:v1:visited`），刷新保留；HUD 可重置。
- **配乐**：主站与需要配乐的景点都有明快的生成式配乐（大调五声音阶、中高音区、分解和弦，以及卡林巴/古筝/木琴/竹笛/钟琴等不同主奏），速度 66–96 BPM；首次点击/按键后淡入，右上角小喇叭可随时开关，偏好写入 `localStorage`（`skyroam:v1:sound`）。进入不同场景会交叉淡化到各自主题：古塔偏古筝、市井偏木琴与木鱼、华山偏竹笛、园区偏木琴律动；西湖、清明上河·汴京、莫高窟自带环境音，主站配乐会自动让位，场景内也不再显示主站喇叭。
- **深链**：`#/scene/west-lake` 可直接打开对应场景。
- **降级**：WebGL 不可用时自动展示静态景点列表，可直接打开场景。

## 接入新场景

1. 在 `public/scenes/{洲}/{国}/{省}/{市}/{scene-id}/` 新建文件夹。
2. 编写 `meta.json`（契约见 `docs/SCENE_GUIDE.md`）与 `index.html`，可选 `thumb.svg`。
3. 运行 `npm run manifest` 重新生成清单，`npm run validate` 检查合规。
4. 在 README 的景点表中登记该场景。
5. 提交 PR，附带资源来源、作者与许可证信息。

`meta.json` 是唯一注册入口；`npm run validate` 会校验必填字段、入口文件、坐标、许可证、绝对路径以及 README 与场景的一致性。

## 技术要点

- **大陆几何与地貌**：Natural Earth GeoJSON 在构建期完成环展开、反经线处理、南极钳制、≤1.5° 细分与三角化，并做共享边一致细分；生成 UV、画家式地貌配色贴图（翡翠低地、赭色旱区、岩灰山地、雪线）与增强起伏贴图，配色阶段同时烘焙西北向山体阴影，运行时由 `MeshStandardMaterial` 的 map + bumpMap 呈现层次。海面为独立着色器：纬度色带、菲涅耳、缓慢波面与太阳高光。
- **国境与行政区划**：世界其他国界来自 Natural Earth；中国国界与省界来自 DataV 权威省级边界（含台湾省与南海诸岛）。地图只展示到省一级，不再绘制市级边界。
- **分层迷雾**：未探索/无 POI 区域使用更厚重的云层遮挡；到访后按 `admin.province` 解析出 DataV 的省级**矢量多边形**，在运行时绘制 4096×2048 羽化遮罩（R8 纹理）并叠加金色省界，整省驱散迷雾，配合 1.2s 渐显动画。云层着色器叠加三个尺度的云图采样、阴影偏移厚度与太阳方向光照，形成有体积感的云海而不是白纱；形状与省界来自同一份矢量数据，不会出现低分辨率 ID 贴图的锯齿或错位；近距离仍保留约 0.72–0.96 的雾层。国家级退雾已关闭，探索完全由省级遮罩驱动；云层为构建期三维噪声烘焙的双通道云图。
- **星空与大气**：程序化星空分主星场、银河带与尘埃层，按时间缓慢旋转并闪烁；大气由贴地菲涅耳壳与屏幕空间柔光晕共同构成，避免出现与星球分离的硬边灰环。
- **标记与聚合**：DOM 标记；城市级及以上使用缩略图圆章 + 名称 + 数量徽标，点位层显示景点缩略图与常显名称；省/市级标签做屏幕空间避让（下方 → 上方 → 右 → 左，全占用时悬停显示），相机距离决定洲/国/省/市/点位层级。
- **层级 LOD 聚合**：以清单中的行政区树为唯一层级来源，相机距离决定展示层级；点位层先按同城地理距离聚类（两两 ≤20km 合并为多点簇，采用完整连接避免链式拉长），再做屏幕包围盒合并（圆点 + 缩略卡的视觉矩形相交或间隙 <10px 时并入同一标记），旋转时不抖动。
- **单 iframe 门户**：复用同一个 iframe，宿主 overlay 只保留返回按钮、标题与错误态；穿越结束后宿主过渡层立即退场，场景自己的加载页接管；场景通过 `postMessage` 上报 `ready` / `progress` / `exit`；打开期间暂停主站渲染与时钟，关闭时置 `about:blank` 释放 WebGL 上下文。
- **生成式配乐**：不加载任何音频文件，由 Web Audio 现场合成。固定大调五声音阶与 I–IV–V 大三和弦，主题只改主音、速度、主奏音色、伴奏织体与轻打击；`setInterval` 提前调度乐句，切歌用独立 bus 交叉淡化，页面隐藏时挂起、返回时重排，避免循环接缝、版权与体积负担。西湖、清明上河·汴京、莫高窟自带音频，主题解析直接返回 `null`，主站配乐淡出让位。
- **纯静态与子路径部署**：所有资源使用相对路径 / `BASE_URL` 解析，`BASE_PATH` 可构建到任意子路径。

## 浏览器支持

桌面最新版 Chrome / Edge / Firefox / Safari；移动端支持触摸拖拽与双指缩放（建议 iOS Safari 16+、Android Chrome 110+）。若 WebGL 不可用或上下文丢失，站点自动切换为静态景点列表。

## 当前进展

- [x] 三维地球、地貌配色/起伏、世界国界/中国省界、星空
- [x] 主站视觉重构：画家式地貌与山体阴影、海面波光、体积云海、大气辉光与银河、整球构图、开场/目的地抽屉/标签避让
- [x] POI 层级聚合、缩略图标记、黑洞环选择器
- [x] 中文 / 英文 / 拼音 / 首字母与区域检索
- [x] 省级矢量散雾、金色省界、开场穿雾运镜
- [x] 西湖、黄鹤楼、华为武汉研究所等 13 个场景接入；单 iframe 门户、ready/progress 协议、返回按钮
- [x] visited 持久化、深链、WebGL 降级、404 探测
- [x] 验收：单测、13 场景校验、构建、子路径构建、门户端到端
- [ ] 帧率与低端移动设备性能基线
- [ ] 真机 iOS Safari 发布前复核（本环境无 iOS/Safari，按决定跳过）
- [x] 点位层同城 20km 地理聚类 + 屏幕包围盒合并：黄鹤楼与清明上河图·武汉（约 1.1km）合并为黑洞环；华为武汉研究所（约 22km）在缩小时仍与缩略卡重叠，先并入同一簇（3 张卡片），屏幕间隔足够时才单独显示；开封汴京与汴河（约 0.7km）合并；验证时所有标记视觉矩形无重叠
- [x] 3DGS 查看器模板（Spark + SuperSplat 双后端、按需加载、海报过渡、初始机位、paged 流式选项）与 4 个场景接入
- [ ] 视频播放器模板

## 已知限制

- 视频播放器模板尚未内置；3DGS 场景的点云数据托管在 Hugging Face，华山为 SuperSplat 外链嵌入，离线不可用。
- 行政区索引的深度取决于场景元数据：目前省/市节点来自已收录场景；无景点的国家可被搜索到并提示「尚未探索」。
- 接入场景由第三方提供，视觉与交互以其自身实现为准，并非精确复原；地貌配色与起伏为风格化演绎。
- **地图仅作旅行示意**：中国国界与省级边界采用 DataV 数据（含台湾省与南海诸岛），世界其他国界来自 Natural Earth；不作为标准地图、导航或出版用途。
- 地图只展示到省一级；景点仍保留城市/区县层级用于索引、搜索与面包屑。
- 中大西洋、太平洋岛屿等无场景区域的迷雾不会被点亮，这是产品设定。

## 文档

- [`docs/SPEC.md`](docs/SPEC.md)：产品与技术规格。
- [`docs/SCENE_GUIDE.md`](docs/SCENE_GUIDE.md)：场景制作、三方接入、3DGS / 视频规范与 PR 验收清单。
