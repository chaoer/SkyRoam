# 场景制作与三方接入指南

本指南面向两类场景作者：

- **官方 / 内部作者**：直接向本仓库提交程序化或第三方 WebGL 场景（当前接入 9 个，见 README「支持的景点」）。
- **三方贡献者**：通过 PR 提交自建场景（Agent 生成的网页、3DGS 承载页、视频页、交互网页）。

主站只认识两样东西：`meta.json`（注册信息）与 `index.html`（入口页）。场景内部完全自治，主站不会解析或修改你的资源。

---

## 1. 快速开始

```bash
mkdir -p public/scenes/asia/china/zhejiang/hangzhou/my-scene
```

在文件夹内创建：

```
my-scene/
├─ meta.json      # 必填：注册信息与坐标
├─ index.html     # 必填：场景入口（纯静态）
└─ thumb.svg      # 强烈建议：统一风格缩略图（也支持 jpg/png/webp）
```

然后：

```bash
npm run manifest   # 重新生成 public/data/scenes.json
npm run validate   # 校验字段、入口、坐标、许可证与绝对路径
npm run dev        # predev 自动重建清单、行政索引、迷雾多边形与静态资源
```

> **新增到新省份时**：`npm run dev` / `npm run build` 的 prepare 阶段会自动执行 `build-region-polygons`；如果只手动跑了 `npm run manifest`，再执行一次 `node scripts/build-region-polygons.mjs`。否则该景点到访后不会散雾、也没有金色省界。`admin.province` 必须与 DataV 省名完全一致（如「浙江省」）。

最后在 README「支持的景点」表中登记该场景（`npm run validate` 会检查 README 是否包含场景 id），提交 PR。

官方场景固定五级目录 `{continent}/{country}/{province}/{city}/{scene-id}`，便于相对路径引用 `_shared`。三方独立场景不强制该深度，但**入口必须在场景文件夹内**，且 `meta.json` 与 `index.html` 同级。

---

## 2. `meta.json` 契约

```json
{
  "schemaVersion": 1,
  "id": "my-scene",
  "name": {
    "zh": "我的景点",
    "en": "My Scenic Spot",
    "pinyin": ["wodejingdian"],
    "initials": ["wdjd"]
  },
  "aliases": ["别名一", "别名二"],
  "type": "webgl",
  "coords": { "lat": 30.2489, "lon": 120.14, "viewZoom": 1.25 },
  "admin": {
    "continent": "asia",
    "countryISO": "CN",
    "province": "浙江省",
    "city": "杭州市",
    "county": "西湖区"
  },
  "adminNames": {
    "zh": ["亚洲", "中国", "浙江省", "杭州市", "西湖区"],
    "en": ["Asia", "China", "Zhejiang", "Hangzhou", "Xihu"]
  },
  "entry": "index.html",
  "embed": null,
  "thumbnail": "thumb.svg",
  "desc": { "zh": "一句话描述。" },
  "tags": ["关键词"],
  "license": {
    "code": "CC-BY-4.0",
    "attribution": "作者名",
    "sourceUrl": null
  },
  "credits": [{ "role": "author", "name": "作者名" }],
  "generator": { "kind": "hand" },
  "assets": { "format": "webgl", "bytes": 0, "baseUrl": null },
  "status": "live"
}
```

### 字段说明

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `schemaVersion` | 是 | 固定 `1` |
| `id` | 是 | 小写字母 / 数字 / 连字符，**必须等于文件夹名**，全局唯一 |
| `name.zh` | 是 | 主标题；搜索与标记使用 |
| `name.en` | 建议 | 英文名，参与搜索 |
| `name.pinyin` / `initials` | 建议 | 全拼与首字母；不填时构建脚本也会从中文自动生成 |
| `aliases` | 否 | 别名，参与搜索 |
| `type` | 是 | `webgl` / `3dgs` / `video` / `html` |
| `coords` | 是 | 真实经纬度，`lat ∈ [-90,90]`，`lon ∈ [-180,180]` |
| `clarityRadiusKm` | 否 | 预留字段；当前雾按省级行政边界整块清除，**不使用半径** |
| `admin` | 是 | 洲代码、ISO-2 国家码、省/市/县中文名；决定层级聚合与迷雾；省名需与 DataV 完全一致 |
| `adminNames` | 是 | 5 级中英文名，顺序为「洲、国、省、市、县」；决定面包屑与聚合显示 |
| `entry` | 是 | 场景文件夹内的相对入口，官方约定 `index.html` |
| `embed` | 否 | 外链场景：`{ "origin": "https://...", "sandbox": [...], "allow": [...] }` |
| `thumbnail` | 建议 | 相对路径；推荐 16:10 的 SVG |
| `desc` / `tags` | 否 | 展示与搜索辅助 |
| `license` | 是 | `code` + `attribution`；缺失会被校验拦截 |
| `credits` / `generator` | 否 | 来源标注；Agent 生成的场景建议 `generator.kind = "agent"` |
| `assets` | 否 | `{}` 或 `{ format, bytes, baseUrl }`；大资源外链时填 `baseUrl` |
| `status` | 否 | `live`（默认）/ `preview` / `draft`（draft 不进入清单） |

> **迷雾的驱散粒度**：主站用 `admin.province` 匹配 DataV 省级边界；同一省内任意景点访问后整省散雾，并在边界叠加金色描边。场景元数据无需额外字段。构建期把省级矢量多边形抽取到 `region-polygons.json`，运行时绘制高分辨率羽化遮罩。

---

## 3. 场景页面约定

### 3.1 必须遵守

1. **纯静态、免构建**：`index.html` 直接可被浏览器打开；不要依赖打包步骤、Node 服务或环境变量。
2. **相对路径**：`public/` 内禁止 `src="/..."`、`href="/..."`、`url(/...)`、`import("/...")`。子路径部署时绝对路径会 404；`npm run validate` 会扫描并拦截。
3. **入口在文件夹内**：`entry` 不得包含 `..` 或绝对路径。
4. **与宿主通信**（强烈建议）：首帧渲染完成后发送 `{ skyroam: 'ready', id }`；重型加载/计算期间发送 `{ skyroam: 'progress', id, label }`；用户触发出场景（如 Esc）时发送 `{ skyroam: 'exit', id }`。
5. **自包含**：场景不得假设主站会注入任何脚本或样式。主站只会在 iframe 上方绘制返回按钮与加载态。

### 3.2 与宿主通信

```js
const post = (type, label) => {
  if (window.parent === window) return;
  window.parent.postMessage(
    label ? { skyroam: type, id: 'my-scene', label } : { skyroam: type, id: 'my-scene' },
    '*',
  );
};

post('progress', '正在加载场景资源…');   // 重型资源/计算期间持续上报
// ...首帧渲染完成后
requestAnimationFrame(() => requestAnimationFrame(() => post('ready')));

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') post('exit');
});
```

- 宿主会校验 `event.source === iframe.contentWindow`。
- 宿主**不会**向 iframe 注入 Esc，避免与场景自身快捷键（如黄鹤楼用 Esc 退出漫步）冲突；返回按钮始终可用。
- 场景应在**首帧渲染完成**后发送 `{ skyroam: 'ready', id }`（建议 `requestAnimationFrame` 两次）；重型加载/计算期间可发送 `{ skyroam: 'progress', id, label }`。穿越结束后宿主遮罩立即退场，场景自己的加载页接管；`ready` / `progress` 用于生命周期与错误回退，15 秒未触发 iframe load 才报错。`exit` 为可选项；跨域场景必须自行实现。
- `progress` 只负责更新宿主文案，不会替场景完成计算；如果初始化长时间阻塞主线程，宿主也收不到后续 `progress`。请拆到 Worker、分片执行，或先让出事件循环再上报。
- 宿主在打开期间暂停主站渲染，返回后恢复镜头位姿；场景无需处理这些。

### 3.3 官方共享套件（可选）

示例场景使用 `public/scenes/_shared/scene-kit.js`：

```html
<script type="importmap">
  { "imports": { "three": "../../../../../_shared/vendor/three.module.js" } }
</script>
<script type="module">
  import * as THREE from 'three';
  import { createWorld, addGround, addMist, attachSkyRoam } from '../../../../../_shared/scene-kit.js';

  const world = createWorld({ cameraPosition: [0, 16, 58], target: [0, 4, 0] });
  // ... 添加几何 ...
  world.start();
  attachSkyRoam('my-scene');   // 自动发送 ready / 监听 Esc
</script>
```

> 相对路径取决于目录深度。官方场景固定五级，`../../../../../_shared/` 指向 `public/scenes/_shared/`；三方场景位于其他深度时请自行调整。

套件提供：渲染器与自适应、天空渐变、半球光/方向光、雾、鼠标/触摸环绕与滚轮缩放、`onFrame`、`addGround`、`addMist`、`addDust`、`noise2/fbm2`、`canvasTexture`、`attachSkyRoam`。

---

## 4. 场景类型与规范

### 4.1 `webgl`：程序化 / Agent 生成的实时三维网页

- 推荐单文件 `index.html` + 同目录资源；也可拆分 ES Module。
- 使用 importmap 引用共享 three 运行时，避免每个场景重复携带库文件；如需固定版本，也可自带依赖，但目录体积会增大。
- 建议首帧 < 1.5s、移动端 ≥ 30fps；避免每帧新建材质/几何。
- 主站已限制 DPR ≤ 2；场景侧也请自行限制。

### 4.2 `3dgs`：高斯泼溅实景

仓库已内置共享 3DGS 查看器模板：`public/scenes/_shared/splat/splat-viewer.js`，双后端：

- **Spark**（默认，`.spz` / `.ply` / `.splat` / `.ksplat`，支持 `paged` 流式，MIT，`_shared/vendor/spark/`）；
- **SuperSplat Viewer**（`.sog` 原生解码器与回退，MIT，`_shared/vendor/supersplat/`）。

两者按需动态加载，只下载当前实际使用的引擎。

目录示例：

```
my-3dgs-scene/
├─ meta.json                 # "type": "3dgs"
├─ index.html                # 承载页：调用 mountSplat
├─ poster.jpg                # 加载过渡海报（初始机位渲染）
├─ scene.spz                 # 或 .sog / .ply / .splat / .ksplat；≤20MB 可入库
└─ thumb.jpg                 # 16:10 缩略图
```

`index.html` 最小写法（Spark 需要 importmap）：

```html
<script type="importmap">
  {
    "imports": {
      "three": "../../../../../_shared/vendor/three.module.js",
      "three/addons/": "../../../../../_shared/vendor/"
    }
  }
</script>
<script type="module">
  import { mountSplat } from '../../../../../_shared/splat/splat-viewer.js';
  mountSplat({
    id: 'my-3dgs-scene',
    contentUrl: 'https://…/scene.spz',
    posterUrl: './poster.jpg',
    title: '我的景点',
    subtitle: '省 · 市 · 区县',
    attribution: '3DGS 数据：… · CC BY-NC 4.0',
    sizeLabel: '28.0 MB',
    camera: { position: [0, 2, 16], target: [0, 0, 0], fov: 60 },
    // engine: 'auto' | 'spark' | 'supersplat'；paged: true 用于 .spz 流式
  });
</script>
```

- `engine: 'auto'`（默认）：`.sog` 优先 SuperSplat（原生解码器，实测更快），其余 Spark 原生格式优先 Spark；任一引擎失败自动回退另一个。`?engine=spark|supersplat` 可临时强制。
- `paged: true` 用于 1 亿高斯级 `.spz` 流式场景：跳过整包分块下载，由 Spark 按块拉取；该模式只支持 Spark。
- `stallTimeout`：Spark 无进展超时（默认 60s），超时后尝试回退 SuperSplat。
- 进度：整包分块下载显示真实百分比与 MB；未知总大小或 `paged` 流式显示「约 X%」的渐近进度，真实进度到达后自动接管。
- 运行时网络走浏览器 / 系统代理（Chrome / Edge 使用系统代理或 `--proxy-server`；浏览器不读取 `HTTP_PROXY` 环境变量，页面 JS 也无法指定代理）。
- `contentUrl` 可以是本地相对路径或外链；>20MB 请放到对象存储 / Hugging Face，并在 `meta.json` 的 `assets.baseUrl` 写明来源。
- 外链数据只解析一次 Hugging Face 签名 CDN 地址，随后用 3–4 路 8MB Range 分块下载；429 / 403 会退避并回退原始 URL 重新签名，失败再回退单连接。
- 下载结果写入 Cache Storage，二次进入直接命中；调试时可加 `?nocache=1` 跳过缓存。HF resolver 限流为 3000 次 / 5 分钟，不要把 `huggingface.co` 当作每个分块的地址。
- `hf-mirror.com` 没有浏览器 CORS：页面 `fetch` 不能直接读。仓库提供 `workers/hf-proxy.js`（Cloudflare Worker）：服务端先试 hf-mirror、再试 HF，并补 CORS + Range；429 时前端自动切换。部署后把地址填入 `HF_PROXY_DEFAULT`，或运行时用 `?proxy=`。
- 部署步骤见 `workers/README.md`；生产环境也可直接把数据放到支持 CORS + Range 的对象存储。
- `camera` 强烈建议填写：部分扫描数据含离群高斯，自动取景可能过远；初始机位请与海报同一位姿。
- 模板已处理 `progress` / `ready` / `exit`、海报淡入、错误态与重置视角，场景页无需重复实现。
- 加载失败时模板给出可读提示和重试；宿主 15s 计时只覆盖 iframe load，不覆盖点云下载。

### 4.2.1 `webgl` 网格模型（GLB）

摄影测量 / OBJ 模型请离线转为 GLB（meshopt + WebP），再用共享模型查看器：

```html
<script type="importmap">
  { "imports": { "three": "../../../../../_shared/vendor/three.module.js" } }
</script>
<script type="module">
  import { mountModel } from '../../../../../_shared/model/model-viewer.js';
  mountModel({
    id: 'my-model',
    url: './model.glb',
    posterUrl: './poster.jpg',
    title: '我的模型',
    subtitle: '省 · 市 · 区县',
    attribution: '实景网格：… · CC BY-NC 4.0',
  });
</script>
```

- 不要在浏览器运行时直接解析 OBJ/USDZ：OBJ 文本大、无 PBR；USDZ 主要面向 iOS AR Quick Look，不作为网页渲染格式。
- GLB 建议使用 `meshopt` 压缩 + 2048 WebP 纹理；单场景建议 <10MB。
- 查看器自动按包围盒取景，支持拖拽环绕、滚轮 / 双指缩放、自动旋转与重置。

### 4.3 `video`：影像 / 动画

- 用 `<video controls playsinline>` 承载本地或外链视频；默认静音（宿主已允许 `autoplay`，但仍建议尊重用户）。
- 提供封面帧；大于 20MB 的视频走 `assets.baseUrl` 外链。
- 视频不得自动全屏或劫持键盘；Esc 需返回主站。

### 4.4 `html`：任意交互网页

- 可以是数据可视化、互动叙事、小游戏等。
- 必须纯静态；不得请求需要密钥的接口。
- 若页面来自其他站点，使用 `embed.origin` 声明来源，并在 `embed.sandbox` / `embed.allow` 中给出最小权限。
- 当前「清明上河图·武汉」「千里江山图」即此类：p5.js 长卷，p5 与字体已本地 vendor；打开即自动绘制，需按 3.2 上报 progress/ready。
- 长卷/自动播放类场景在首帧后 ready；后续绘制进度可继续上报 progress，但不要依赖宿主加载层展示场景内部进度条。

### 4.5 安全

- 同源场景与主站共享 origin，请注意不要读写主站 `localStorage` 中的探索状态。
- 跨域外链必须声明 `embed.origin`；宿主仅据此记录，不做内容担保。
- 场景不得采集用户信息、不得加载未经许可的第三方追踪脚本。

---

## 5. 缩略图规范

- 比例 16:10（如 320×200），SVG 优先；若无 SVG，提供 JPG/PNG/WebP。
- 风格：深色渐变背景 + 地标剪影 + 少量高光，与主站「卡通低多边形」一致。
- 用于黑洞环选择器与静态降级列表；请确保在 128×80 尺寸下仍可辨识。

---

## 6. 提交 PR 的流程

1. Fork 仓库，从 `main` 建分支。
2. 新建场景文件夹（建议五级目录；三方独立场景可自定义深度）。
3. 填写 `meta.json`，编写 `index.html`，添加缩略图。
4. 运行：
   ```bash
   npm run manifest
   npm run validate
   npm test
   ```
5. 在 `README.md` 的「支持的景点」表中登记：名称、id、地区、类型、入口、来源、许可。
6. 提交 PR，说明：
   - 资源来源（自制 / 公开数据集 / Agent 生成，附工具与提示词索引）。
   - 作者与许可证（必须允许托管与展示）。
   - 资源体积与外部依赖。
   - 截图或录屏（可选但强烈建议）。

### 维护者新增景点流程

1. **建目录与元数据**：`public/scenes/{continent}/{country}/{province}/{city}/{scene-id}/`；`meta.json` 的 `id` 必须等于文件夹名，`admin.province` 与 DataV 省名一致。
2. **场景页自包含**：入口 `index.html`，相对路径；第三方库、字体、贴图本地 vendor；不依赖构建、Node 服务或密钥接口。
3. **接入宿主桥**：进入即发 `progress`；重型资源/计算持续上报；首帧后发 `ready`；可选 `exit`。重计算拆 Worker/分片，避免阻塞主线程。
4. **刷新派生数据**：`npm run manifest`；新省份执行 `node scripts/build-region-polygons.mjs`（或 `npm run dev` / `build` 让 prepare 自动执行）。
5. **校验**：`npm run validate`、`npm test`；确认 `public/data/scenes.json` 与 `public/data/admin/region-polygons.json` 已包含新场景/省份。
6. **登记文档**：README 景点表补一行，写清地区、类型、入口、来源、许可证；同步「当前收录 N 个」、来源说明；必要时更新 SPEC 的场景数量/状态。
7. **浏览器验收**：搜索命中、进入场景、加载层/进度、返回、雾散与省界、移动端；场景自身 Esc 不被宿主抢占。
8. **提交**：连同 `public/scenes/**`、`public/data/scenes.json`、`public/data/admin/region-polygons.json`、README 与 docs 一起提交。

### 维护者验收清单

- [ ] `npm run validate` 通过；README 已登记。
- [ ] `index.html` 在子路径部署下可打开（无绝对路径）。
- [ ] 桌面与移动端可正常环视；返回按钮可退出；场景自身的 Esc 行为不被宿主抢占。
- [ ] 场景加载失败有可读提示，不会卡死宿主。
- [ ] 许可证允许托管；来源与作者标注清楚。
- [ ] 场景体积 <10MB（或大资源已外链），首帧 <2s。
- [ ] 不采集用户数据、不引入追踪。

---

## 7. 本地调试技巧

- 主站打开 `#/scene/{id}` 可直接进入场景，便于反复调试。
- 主站查询参数 `?intro=off` 跳过开场、`?fog=off` 关闭迷雾，仅用于本地排查。
- 单独打开场景页时，`postMessage` 不会发送（无父页面），Esc 也不会返回；这是预期行为。
- 场景页控制台可直接 import 调试；`window.SkyRoam` 暴露 `exit()` 与 `ready()`。
- 修改 `meta.json` 后必须重新 `npm run manifest`，否则主站仍显示旧数据；`npm run validate` 会对比清单并提示不一致。
