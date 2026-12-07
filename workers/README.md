# SkyRoam HF CORS Worker

`hf-mirror.com` 不返回浏览器需要的 CORS 头，页面里直接 `fetch` 会被拦；地址栏/新标签能下载，是因为顶层导航不受 CORS 限制。这个 Worker 在 Cloudflare 边缘节点取文件，补上 CORS 与 Range 头，前端就能在 429 时自动切换，不需要用户手动下载。

它只代理 `ALLOWED_REPOS` 允许的 Hugging Face 仓库，先试 `hf-mirror.com`，失败再试 `huggingface.co`，不是开放代理。

## 部署方式 A：Cloudflare Dashboard（不需要命令行）

1. 注册/登录 <https://dash.cloudflare.com/>（免费计划即可）。
2. 进入 **Workers & Pages → Create → Worker**。
3. 名称填 `skyroam-hf-proxy`，创建后点 **Edit code**。
4. 把本目录的 `hf-proxy.js` 全部粘贴进去，点 **Deploy**。
5. 复制生成的地址，形如：
   `https://skyroam-hf.<你的子域>.workers.dev/`

## 部署方式 B：Wrangler CLI

```bash
cd workers
npx wrangler login
npx wrangler deploy
```

部署完成后同样会输出 `https://skyroam-hf.<子域>.workers.dev/`。

## 验证

```bash
curl -I -H "Range: bytes=0-0" \
  "https://<worker 地址>/?url=https%3A%2F%2Fhuggingface.co%2Fdatasets%2FFUNESWORLD%2F3dgs-cultural-heritage%2Fresolve%2Fmain%2Fscenes%2Fthe-hanging-sculptures-of-the-xiaoxitian.sog"
```

期望：

- `HTTP/2 206`
- `access-control-allow-origin: *`
- `content-range: bytes 0-0/84112629`

## 接到前端

部署后把地址填到：

`public/scenes/_shared/splat/splat-viewer.js`

```js
const HF_PROXY_DEFAULT = 'https://skyroam-hf.<子域>.workers.dev/';
```

临时测试也可以在场景 URL 上加：

```text
?proxy=https://skyroam-hf.<子域>.workers.dev/
```

前端会先用 HF 官方，失败（尤其 429）或超时后自动切到 Worker；下载结果仍会缓存到 Cache Storage。

## 账号暴露

- Worker 的公开 URL 只包含 `workers.dev` 子域，**不包含**邮箱、账号 ID、付款信息或 API token。
- `workers.dev` 子域是账号级的，可能带你的账号名；可以在 Cloudflare 改成中性子域，或绑定自定义域名并关闭 `workers.dev` 路由。前端改用自定义域名后，公开的只有域名。
- Worker URL 会写在前端里，任何人都能调用（受 `ALLOWED_REPOS` 限制目标，但不限制调用量）。免费计划有请求额度，必要时加 Origin 校验或限流。
- `wrangler login` 的本地登录态在 `.wrangler/`（或用户目录），不要提交；本仓库已忽略 `.wrangler/` 和 `.dev.vars`。
- Worker 从 Cloudflare 边缘访问 HF / hf-mirror，用户浏览器不直连 HF，家庭 IP 不会暴露给 HF。

## 限流

- 默认按 `CF-Connecting-IP`，每 IP **120 次/分钟**；超出返回 `429` + `Retry-After: 60`。
- 这是一次 84MB 场景约 12 个 Range 请求，约可加载 9 次/分钟/IP；可在 `hf-proxy.js` 顶部调整 `RATE_MAX` / `RATE_WINDOW_MS`。
- 当前是 Worker isolate 内的内存限流（best effort），跨 isolate 不共享，能挡随手刷，但不是硬保证。
- 需要硬限流：取消 `wrangler.toml` 里 `[[ratelimits]]` 的注释（Cloudflare 原生 Rate Limiting binding，是否可用取决于账号/计划），或在 Cloudflare 控制台配置 WAF Rate Limiting 规则。
- 没有加 Origin 白名单，按 IP 限流。

## 新增 HF 数据集或模型

默认允许 `FUNESWORLD/3dgs-cultural-heritage`。以后接新的 HF 数据集或模型时，不需要改 Worker 逻辑，只改允许列表：

- **wrangler**：编辑 `wrangler.toml` 的 `[vars]`：
  ```toml
  ALLOWED_REPOS = "FUNESWORLD/3dgs-cultural-heritage,SkyRoam/assets,OtherOrg/*"
  ```
  然后 `npx wrangler deploy`。
- **Dashboard**：Worker → Settings → Variables and Secrets，添加/修改 `ALLOWED_REPOS`，保存并重新 Deploy。
- **直接改代码**：修改 `hf-proxy.js` 顶部的 `DEFAULT_ALLOWED_REPOS`（适合 Dashboard Quick Edit）。
- 支持 `org/*` 整个组织；文件扩展名只允许 `.sog` / `.spz` / `.ply` / `.splat` / `.ksplat`。
- 同时兼容 HF datasets（`/datasets/<org>/<repo>/resolve/...`）和 models（`/<org>/<repo>/resolve/...`）两种 URL。
- 前端只需要把场景的 `contentUrl` 指向新的 HF 地址；Worker 会校验仓库与扩展名，查看器无需改动。

## 注意

- **允许列表**：`hf-proxy.js` 的 `DEFAULT_ALLOWED_REPOS` / `wrangler.toml` 的 `ALLOWED_REPOS` 只放需要代理的 org/repo；加新数据集或模型时同步补充，避免变成开放代理。
- **免费计划**：Workers 免费计划有每日请求数限制；静态大文件会走 Worker 请求。一般演示够用，量大时建议直接把 `.sog` 放到 R2/OSS/COS 并配置 CORS + Range。
- **国内访问**：`workers.dev` 子域在部分地区可能不稳定；给 Worker 绑定自定义域名通常更稳。Worker 自身在 Cloudflare 边缘访问 hf-mirror / HF，不依赖用户直连。
- 不要把 Worker 做成无限制的 URL 代理；当前实现只允许上面的 org/repo 与 `.sog` / `.spz` / `.ply` / `.splat` / `.ksplat` 扩展名。
