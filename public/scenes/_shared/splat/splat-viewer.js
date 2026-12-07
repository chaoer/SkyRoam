/**
 * SkyRoam 3DGS 场景共享查看器。
 * 基于自托管的 SuperSplat Viewer（MIT），加载 .sog / .ply / .spz 等高斯泼溅数据。
 * 负责：加载进度、海报过渡、错误态、重置视角、与宿主 ready/progress/exit 协议。
 */
import { createViewer } from '../vendor/supersplat/index.js';

const STYLE_ID = 'sr-splat-style';

const CSS = `
.sr-splat-overlay{position:fixed;inset:0;z-index:50;display:flex;align-items:flex-end;
  background:#05070c;transition:opacity .6s ease;overflow:hidden}
.sr-splat-overlay.is-done{opacity:0;pointer-events:none}
.sr-splat-poster{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;
  filter:saturate(1.05) brightness(.86);transform:scale(1.02)}
.sr-splat-shade{position:absolute;inset:0;
  background:linear-gradient(180deg,rgba(5,7,12,.1) 0%,rgba(5,7,12,.35) 45%,rgba(5,7,12,.92) 100%)}
.sr-splat-copy{position:relative;width:100%;max-width:760px;padding:0 32px 44px;color:#f2f5f8;
  font-family:"PingFang SC","Microsoft YaHei",system-ui,sans-serif}
.sr-splat-kicker{font-size:11px;letter-spacing:.32em;color:#7fe3d4;margin-bottom:10px}
.sr-splat-copy h1{margin:0;font-size:clamp(26px,4vw,44px);font-weight:600;letter-spacing:.04em;
  text-shadow:0 2px 18px rgba(0,0,0,.6)}
.sr-splat-copy p{margin:8px 0 22px;font-size:13px;color:rgba(235,242,248,.72);letter-spacing:.08em}
.sr-splat-progress{position:relative;height:2px;width:min(420px,72vw);background:rgba(255,255,255,.16);
  overflow:hidden;border-radius:2px}
.sr-splat-progress i{display:block;height:100%;width:0;background:linear-gradient(90deg,#5fd0c7,#ffe6a8);
  transition:width .3s ease}
.sr-splat-overlay.is-indeterminate .sr-splat-progress i{width:34%;animation:sr-splat-slide 1.4s ease-in-out infinite}
@keyframes sr-splat-slide{0%{transform:translateX(-110%)}100%{transform:translateX(310%)}}
.sr-splat-status{margin-top:12px;font-size:12px;color:rgba(235,242,248,.6);letter-spacing:.04em;
  font-variant-numeric:tabular-nums}
.sr-splat-credit{position:absolute;right:18px;bottom:14px;font-size:10px;color:rgba(235,242,248,.42);
  letter-spacing:.05em;text-align:right;line-height:1.5}
.sr-splat-hint{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:40;
  padding:7px 14px;border-radius:999px;background:rgba(8,12,20,.62);color:rgba(235,242,248,.8);
  font:12px/1.4 "PingFang SC","Microsoft YaHei",system-ui,sans-serif;letter-spacing:.06em;
  backdrop-filter:blur(6px);transition:opacity .8s ease;pointer-events:none}
.sr-splat-hint.is-hidden{opacity:0}
.sr-splat-reset{position:fixed;right:16px;bottom:16px;z-index:40;border:1px solid rgba(255,255,255,.18);
  background:rgba(8,12,20,.55);color:rgba(235,242,248,.82);border-radius:999px;padding:8px 14px;
  font:12px/1 "PingFang SC","Microsoft YaHei",system-ui,sans-serif;letter-spacing:.08em;cursor:pointer;
  backdrop-filter:blur(6px);opacity:0;pointer-events:none;transition:opacity .5s ease}
.sr-splat-reset.is-on{opacity:1;pointer-events:auto}
.sr-splat-reset:hover{border-color:rgba(127,227,212,.6);color:#fff}
.sr-splat-error{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;
  background:rgba(5,7,12,.92);color:#f2f5f8;font-family:"PingFang SC","Microsoft YaHei",system-ui,sans-serif}
.sr-splat-error.is-on{display:flex}
.sr-splat-error>div{max-width:420px;padding:0 28px;text-align:center}
.sr-splat-error h2{margin:0 0 12px;font-size:20px;font-weight:600;letter-spacing:.04em}
.sr-splat-error p{margin:0 0 22px;font-size:13px;line-height:1.8;color:rgba(235,242,248,.66)}
.sr-splat-error button{border:1px solid rgba(127,227,212,.5);background:rgba(127,227,212,.1);
  color:#bdf6ee;border-radius:999px;padding:10px 22px;font:13px/1 inherit;letter-spacing:.1em;cursor:pointer}
`;

function installStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}

function installViewerCss() {
  if (document.getElementById('sr-splat-vendor-css')) return Promise.resolve();
  return new Promise((resolve) => {
    const link = document.createElement('link');
    link.id = 'sr-splat-vendor-css';
    link.rel = 'stylesheet';
    link.href = new URL('../vendor/supersplat/index.css', import.meta.url).href;
    link.onload = link.onerror = () => resolve();
    document.head.appendChild(link);
  });
}

function formatMB(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const MIN_PARALLEL_BYTES = 16 * 1024 * 1024;
const RANGE_CHUNK = 4 * 1024 * 1024;

function isHttpUrl(url) {
  return /^https?:\/\//i.test(url);
}

function filenameFromUrl(url) {
  try {
    return decodeURIComponent(new URL(url).pathname.split('/').pop() || 'scene.sog');
  } catch {
    return 'scene.sog';
  }
}

async function fetchRange(url, start, end, signal) {
  const res = await fetch(url, {
    headers: { Range: `bytes=${start}-${end}` },
    signal,
    cache: 'no-store',
  });
  if (res.status !== 206) throw new Error(`HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  const want = end - start + 1;
  if (buf.byteLength !== want) throw new Error(`got ${buf.byteLength}, want ${want}`);
  return buf;
}

async function fetchRangeRetry(url, start, end, signal, attempts = 3) {
  let last;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fetchRange(url, start, end, signal);
    } catch (err) {
      last = err;
      if (signal.aborted) throw err;
      await new Promise((r) => setTimeout(r, 350 * (i + 1)));
    }
  }
  throw last;
}

/**
 * Hugging Face 对单连接有明显限速，但支持 CORS + Range。
 * 分块并发下载能显著提升首屏速度；任一分块失败则整体回退单连接。
 */
async function downloadByRanges(url, { signal, concurrency, onProgress }) {
  const probe = await fetch(url, {
    headers: { Range: 'bytes=0-0' },
    signal,
    cache: 'no-store',
  });
  if (probe.status !== 206) throw new Error(`no range support: HTTP ${probe.status}`);
  const match = /\/(\d+)$/.exec(probe.headers.get('Content-Range') || '');
  const total = match ? Number(match[1]) : 0;
  if (!total) throw new Error('missing content total');
  await probe.arrayBuffer(); // 释放探测响应
  if (total < MIN_PARALLEL_BYTES) return null;

  const ranges = [];
  for (let start = 0; start < total; start += RANGE_CHUNK) {
    ranges.push([start, Math.min(start + RANGE_CHUNK, total) - 1]);
  }

  const parts = new Array(ranges.length);
  let next = 0;
  let loaded = 0;
  const worker = async () => {
    for (;;) {
      const index = next++;
      if (index >= ranges.length) return;
      const [start, end] = ranges[index];
      const buf = await fetchRangeRetry(url, start, end, signal);
      parts[index] = buf;
      loaded += buf.byteLength;
      onProgress?.(loaded, total);
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concurrency, ranges.length) }, () => worker()),
  );

  return {
    blob: new Blob(parts, { type: 'application/octet-stream' }),
    total,
    filename: filenameFromUrl(url),
  };
}

export async function mountSplat(options) {
  const {
    id,
    contentUrl,
    posterUrl,
    title = '',
    subtitle = '',
    attribution = '',
    sizeLabel = '',
    settings,
    camera,
    parallel = true,
  } = options;

  installStyle();

  const overlay = document.createElement('div');
  overlay.className = 'sr-splat-overlay is-indeterminate';
  overlay.innerHTML = `
    ${posterUrl ? `<img class="sr-splat-poster" src="${posterUrl}" alt="">` : ''}
    <div class="sr-splat-shade"></div>
    <div class="sr-splat-copy">
      <div class="sr-splat-kicker">3DGS 实景 · 高斯泼溅</div>
      <h1>${title}</h1>
      <p>${subtitle}</p>
      <div class="sr-splat-progress"><i></i></div>
      <div class="sr-splat-status">正在建立空间锚点…</div>
    </div>
    ${attribution ? `<div class="sr-splat-credit">${attribution}</div>` : ''}
  `;
  document.body.appendChild(overlay);

  const bar = overlay.querySelector('.sr-splat-progress i');
  const status = overlay.querySelector('.sr-splat-status');

  const hint = document.createElement('div');
  hint.className = 'sr-splat-hint is-hidden';
  hint.textContent = '拖拽旋转 · 滚轮缩放 · 双指平移';
  document.body.appendChild(hint);

  const reset = document.createElement('button');
  reset.className = 'sr-splat-reset';
  reset.type = 'button';
  reset.textContent = '重置视角';
  document.body.appendChild(reset);

  const error = document.createElement('div');
  error.className = 'sr-splat-error';
  error.innerHTML = `
    <div>
      <h2>点云加载失败</h2>
      <p>可能是网络中断或数据源暂时不可用。${sizeLabel ? `该场景点云约 ${sizeLabel}，` : ''}可以重试，或稍后再来。</p>
      <button type="button">重试</button>
    </div>
  `;
  document.body.appendChild(error);
  error.querySelector('button').addEventListener('click', () => location.reload());

  const post = (type, label) => {
    if (window.parent === window) return;
    window.parent.postMessage(label ? { skyroam: type, id, label } : { skyroam: type, id }, '*');
  };

  let viewer = null;
  let lastProgressAt = 0;
  let readySent = false;
  let progress = 0;
  let objectUrl = null;
  let downloadAbort = null;

  const markReady = () => {
    if (readySent) return;
    readySent = true;
    overlay.classList.add('is-done');
    reset.classList.add('is-on');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      post('ready');
      hint.classList.remove('is-hidden');
      setTimeout(() => hint.classList.add('is-hidden'), 4200);
    }));
    setTimeout(() => overlay.remove(), 700);
  };

  const showError = (message) => {
    overlay.classList.add('is-done');
    error.classList.add('is-on');
    if (message) error.querySelector('p').textContent = message;
    post('progress', '点云加载失败');
  };

  const slowTimer = setTimeout(() => {
    if (progress <= 0 && !readySent) {
      status.textContent = `网络较慢，正在从 Hugging Face 拉取点云${sizeLabel ? `（约 ${sizeLabel}）` : ''}…`;
    }
  }, 20000);

  let failTimer = 0;

  const updateProgress = (p) => {
    progress = Math.max(progress, Math.min(100, p));
    overlay.classList.remove('is-indeterminate');
    bar.style.width = `${progress.toFixed(1)}%`;
    const now = performance.now();
    if (now - lastProgressAt > 320) {
      lastProgressAt = now;
      status.textContent = progress >= 99.5
        ? '点云就位，正在排布高斯…'
        : `正在下载高斯点云 · ${progress.toFixed(0)}%${sizeLabel ? `（约 ${sizeLabel}）` : ''}`;
      post('progress', `正在下载高斯点云 ${progress.toFixed(0)}%`);
    }
  };

  try {
    const baseSettings = settings ?? {
      version: 2,
      tonemapping: 'none',
      highPrecisionRendering: false,
      background: { color: [0.02, 0.03, 0.05] },
      postEffectSettings: {
        sharpness: { enabled: false, amount: 0 },
        bloom: { enabled: false, intensity: 0.1, blurLevel: 2 },
        grading: { enabled: false, brightness: 1, contrast: 1, saturation: 1, tint: [1, 1, 1] },
        vignette: { enabled: false, intensity: 0.5, inner: 0.3, outer: 0.75, curvature: 1 },
        fringing: { enabled: false, intensity: 0.5 },
      },
      animTracks: [],
      cameras: [],
      annotations: [],
      startMode: 'default',
    };

    status.textContent = `正在连接点云${sizeLabel ? `（约 ${sizeLabel}）` : ''}…`;
    post('progress', '正在连接高斯点云');

    if (camera) {
      baseSettings.cameras = [{ initial: camera }];
    }

    await installViewerCss();

    // HF 单连接被限速；支持 Range 时用分块并发下载，拼成 Blob 交给查看器。
    let finalUrl = contentUrl;
    let contentFilename;
    if (parallel && isHttpUrl(contentUrl)) {
      downloadAbort = new AbortController();
      status.textContent = `正在分块下载点云${sizeLabel ? `（约 ${sizeLabel}）` : ''}…`;
      post('progress', '正在分块下载高斯点云');
      try {
        const concurrency = window.matchMedia('(pointer: coarse)').matches ? 4 : 6;
        const result = await downloadByRanges(contentUrl, {
          signal: downloadAbort.signal,
          concurrency,
          onProgress: (loaded, total) => {
            progress = Math.max(progress, Math.min(100, (loaded / total) * 100));
            overlay.classList.remove('is-indeterminate');
            bar.style.width = `${progress.toFixed(1)}%`;
            const now = performance.now();
            if (now - lastProgressAt > 320) {
              lastProgressAt = now;
              status.textContent = `正在分块下载点云 · ${formatMB(loaded)} / ${formatMB(total)}`;
              post('progress', `正在下载高斯点云 ${Math.round((loaded / total) * 100)}%`);
            }
          },
        });
        if (result) {
          objectUrl = URL.createObjectURL(result.blob);
          finalUrl = objectUrl;
          contentFilename = result.filename;
          status.textContent = '点云已下载，正在排布高斯…';
          post('progress', '点云已下载，正在排布高斯');
        }
      } catch (err) {
        if (!downloadAbort.signal.aborted) {
          console.warn('[skyroam] 分块下载失败，回退单连接下载', err);
          status.textContent = '分块下载失败，正在回退普通下载…';
        }
      }
    }

    failTimer = window.setTimeout(() => {
      if (!readySent) showError(`点云加载超时${sizeLabel ? `（约 ${sizeLabel}）` : ''}，请检查网络后重试。`);
    }, 180000);

    viewer = await createViewer({
      container: document.body,
      contentUrl: finalUrl,
      contentFilename,
      posterUrl,
      settings: baseSettings,
      ui: false,
      lang: 'zh-CN',
    });
    // 调试句柄：场景在独立 iframe 中，不会污染主站；便于在控制台检查加载状态。
    window.__srViewer = viewer;

    viewer.events.on('progress:changed', (p) => {
      if (objectUrl) {
        // 分块下载已完成，Blob 解析阶段的进度统一显示为排布中。
        overlay.classList.remove('is-indeterminate');
        bar.style.width = '100%';
        status.textContent = '点云就位，正在排布高斯…';
        return;
      }
      if (typeof p === 'number' && Number.isFinite(p)) updateProgress(p);
    });
    viewer.events.on('loaded:changed', (loaded) => {
      if (loaded) {
        clearTimeout(slowTimer);
        clearTimeout(failTimer);
        try {
          if (!camera) viewer.frameScene();
        } catch {
          /* 极少数情况下首帧后仍不可取景，交给用户手动操作 */
        }
        markReady();
      }
    });

    if (viewer.state.loaded) {
      clearTimeout(slowTimer);
      clearTimeout(failTimer);
      try {
        if (!camera) viewer.frameScene();
      } catch {
        /* 忽略 */
      }
      markReady();
    }

    reset.addEventListener('click', () => {
      try {
        viewer?.resetCamera();
      } catch {
        /* 未加载完成时忽略 */
      }
    });
  } catch (err) {
    clearTimeout(slowTimer);
    clearTimeout(failTimer);
    console.error('[skyroam] 3DGS viewer 初始化失败', err);
    showError(`3DGS 渲染器初始化失败：${err?.message ?? err}`);
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') post('exit');
  });

  window.addEventListener('pagehide', () => {
    try {
      downloadAbort?.abort();
    } catch {
      /* 忽略 */
    }
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    try {
      viewer?.destroy();
    } catch {
      /* 销毁失败无需处理 */
    }
  });
}
