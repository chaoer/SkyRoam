/**
 * SkyRoam 3DGS 场景共享查看器。
 * 双后端：
 *  - Spark（默认，three.js）：.spz / .ply / .splat / .ksplat / .sog，支持 paged 流式；
 *  - SuperSplat（回退）：.sog / .ply / .splat / .spz / .lcc2。
 * 只负责加载进度、海报过渡、错误态、重置视角与宿主 ready/progress/exit 协议；
 * 渲染引擎按需动态加载，只下载当前实际使用的那一个。
 */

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
.sr-splat-context{position:fixed;left:16px;top:68px;z-index:40;max-width:min(360px,calc(100vw - 32px));
  padding:8px 12px;border:1px solid rgba(255,255,255,.14);border-radius:12px;background:rgba(8,12,20,.58);
  color:rgba(235,242,248,.82);font:12px/1.45 "PingFang SC","Microsoft YaHei",system-ui,sans-serif;
  letter-spacing:.04em;backdrop-filter:blur(8px);pointer-events:none}
.sr-splat-context strong{display:block;color:#fff;font-size:13px;font-weight:600}
.sr-splat-context small{display:block;color:rgba(235,242,248,.58);font-size:10px}
.sr-splat-hint{position:fixed;left:16px;bottom:16px;z-index:40;
  padding:8px 12px;border-radius:999px;background:rgba(8,12,20,.62);color:rgba(235,242,248,.8);
  font:12px/1.4 "PingFang SC","Microsoft YaHei",system-ui,sans-serif;letter-spacing:.06em;
  backdrop-filter:blur(6px);pointer-events:none}
.sr-splat-hint.is-hidden{opacity:1}
.sr-splat-reset{position:fixed;right:16px;bottom:16px;z-index:40;border:1px solid rgba(255,255,255,.18);
  background:rgba(8,12,20,.55);color:rgba(235,242,248,.82);border-radius:999px;padding:8px 14px;
  font:12px/1 "PingFang SC","Microsoft YaHei",system-ui,sans-serif;letter-spacing:.08em;cursor:pointer;
  backdrop-filter:blur(6px);opacity:0;pointer-events:none;transition:opacity .5s ease}
.sr-splat-reset.is-on{opacity:1;pointer-events:auto}
.sr-splat-reset:hover{border-color:rgba(127,227,212,.6);color:#fff}
@media (max-width:600px){
  .sr-splat-context{left:max(12px,env(safe-area-inset-left,0px));top:max(56px,calc(env(safe-area-inset-top,0px) + 54px));max-width:calc(100vw - 24px)}
  .sr-splat-hint{left:max(12px,env(safe-area-inset-left,0px));bottom:max(12px,env(safe-area-inset-bottom,0px));max-width:calc(100vw - 150px);font-size:11px}
  .sr-splat-reset{right:max(12px,env(safe-area-inset-right,0px));bottom:max(12px,env(safe-area-inset-bottom,0px));padding:9px 10px;font-size:11px}
}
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

function installSuperSplatCss() {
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
const RANGE_CHUNK = 8 * 1024 * 1024;
const CACHE_NAME = 'skyroam-3dgs-v1';

// 部署 Cloudflare Worker 后填这里，例如 'https://skyroam-hf.<subdomain>.workers.dev/'
// 也可用 ?proxy= 在运行时覆盖。
const HF_PROXY_DEFAULT = 'https://skyroam-hf-proxy.jiananhe2013.workers.dev/';

async function readCachedBlob(url) {
  if (!('caches' in window)) return null;
  try {
    const cache = await caches.open(CACHE_NAME);
    const hit = await cache.match(url);
    return hit ? await hit.blob() : null;
  } catch {
    return null;
  }
}

async function writeCachedBlob(url, blob) {
  if (!('caches' in window)) return;
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(
      url,
      new Response(blob, { headers: { 'content-type': 'application/octet-stream' } }),
    );
  } catch {
    /* 配额不足或隐私模式，忽略 */
  }
}

const SPARK_EXTENSIONS = new Set(['spz', 'ply', 'splat', 'ksplat', 'sog']);
const SUPERSPLAT_EXTENSIONS = new Set(['sog', 'ply', 'splat', 'spz', 'lcc2']);

function isHttpUrl(url) {
  return /^https?:\/\//i.test(url);
}

function filenameFromUrl(url) {
  try {
    return decodeURIComponent(new URL(url, location.href).pathname.split('/').pop() || 'scene.sog');
  } catch {
    return 'scene.sog';
  }
}

function extensionOf(url, filename) {
  let name = filename;
  if (!name && url) {
    try {
      name = new URL(url, location.href).pathname;
    } catch {
      name = url;
    }
  }
  if (!name) return '';
  const base = String(name).split('?')[0].split('#')[0].split('/').pop() || '';
  if (base.endsWith('.compressed.ply')) return 'ply';
  const dot = base.lastIndexOf('.');
  return dot >= 0 ? base.slice(dot + 1).toLowerCase() : '';
}

function engineOrder(engine, ext) {
  const sparkOk = !ext || SPARK_EXTENSIONS.has(ext);
  const ssOk = !ext || SUPERSPLAT_EXTENSIONS.has(ext);
  const order = [];
  if (engine === 'spark') {
    if (sparkOk) order.push('spark');
    if (ssOk) order.push('supersplat');
  } else if (engine === 'supersplat') {
    if (ssOk) order.push('supersplat');
    if (sparkOk) order.push('spark');
  } else {
    // auto：SOG 用 SuperSplat（原生解码器，实测更快）；其余 Spark 原生格式默认 Spark。
    if (ext === 'sog') {
      if (ssOk) order.push('supersplat');
      if (sparkOk) order.push('spark');
    } else {
      if (sparkOk) order.push('spark');
      if (ssOk) order.push('supersplat');
    }
    if (!order.length) order.push('spark', 'supersplat');
  }
  return order;
}

async function fetchRange(url, start, end, signal) {
  const res = await fetch(url, {
    headers: { Range: `bytes=${start}-${end}` },
    signal,
    cache: 'no-store',
  });
  if (res.status !== 206) {
    const err = new Error(`HTTP ${res.status}`);
    err.status = res.status;
    err.retryAfter = Number(res.headers.get('retry-after') || 0);
    throw err;
  }
  const buf = await res.arrayBuffer();
  const want = end - start + 1;
  if (buf.byteLength !== want) throw new Error(`got ${buf.byteLength}, want ${want}`);
  return buf;
}

async function fetchRangeRetry(url, start, end, signal, attempts = 4, fallbackUrl = url) {
  let target = url;
  let last;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fetchRange(target, start, end, signal);
    } catch (err) {
      last = err;
      if (signal.aborted) throw err;
      // 签名 CDN 地址过期/无效时，回退到原始 URL 重新取签名。
      if (err.status === 401 || err.status === 403) target = fallbackUrl;
      const wait = err.retryAfter
        ? Math.min(err.retryAfter * 1000, 8000)
        : Math.min(8000, 500 * 2 ** i);
      await new Promise((r) => setTimeout(r, wait));
    }
  }
  throw last;
}

/**
 * Hugging Face 对单连接有明显限速，但支持 CORS + Range。
 * 分块并发下载能显著提升首屏速度；任一分块失败则整体回退单连接。
 */
async function downloadByRanges(sources, { signal, concurrency, onProgress }) {
  let probe = null;
  let sourceUrl = sources[0];

  // 依次尝试：HF 官方 → CORS Worker。429/404/网络错误都直接换下一个源。
  for (const source of sources) {
    try {
      const candidate = await fetch(source, {
        headers: { Range: 'bytes=0-0' },
        signal,
        cache: 'no-store',
      });
      probe = candidate;
      if (candidate.status === 206) {
        sourceUrl = source;
        break;
      }
      candidate.body?.cancel?.().catch?.(() => {});
    } catch (err) {
      if (signal.aborted) throw err;
    }
  }

  // 所有源都失败：对最后一个源（通常是 Worker）做两次退避重试。
  if (!probe || probe.status !== 206) {
    const last = sources[sources.length - 1];
    for (let attempt = 0; attempt < 2; attempt++) {
      await new Promise((r) => setTimeout(r, 600 * 2 ** attempt));
      try {
        const candidate = await fetch(last, {
          headers: { Range: 'bytes=0-0' },
          signal,
          cache: 'no-store',
        });
        probe = candidate;
        if (candidate.status === 206) {
          sourceUrl = last;
          break;
        }
        candidate.body?.cancel?.().catch?.(() => {});
      } catch (err) {
        if (signal.aborted) throw err;
      }
    }
  }

  if (!probe || probe.status !== 206) {
    const err = new Error(`no range support: HTTP ${probe?.status ?? 'unknown'}`);
    err.status = probe?.status;
    throw err;
  }

  const match = /\/(\d+)$/.exec(probe.headers.get('Content-Range') || '');
  const total = match ? Number(match[1]) : 0;
  if (!total) throw new Error('missing content total');
  // 只解析一次：Hugging Face 会 302 到签名 CDN，后续 Range 直接走 CDN，
  // 不再让每个分块都消耗 HF resolver 的限流额度；Worker 则直接稳定返回。
  const resolvedUrl = probe.url || sourceUrl;
  await probe.arrayBuffer();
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
      const buf = await fetchRangeRetry(resolvedUrl, start, end, signal, 4, sourceUrl);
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
    filename: filenameFromUrl(sources[0]),
  };
}

/** Spark 后端：three.js + SparkRenderer + SplatMesh。 */
async function createSparkBackend({ payload, camera, paged, stallTimeout = 60000, onProgress, onLoaded }) {
  const THREE = await import('three');
  const { SparkRenderer, SplatMesh } = await import('../vendor/spark/spark.module.min.js');
  const { OrbitControls } = await import('../vendor/controls/OrbitControls.js');

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearColor(0x05070c, 1);
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070c);
  const cam = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.01, 1e6);
  scene.add(new SparkRenderer({ renderer }));

  let finished = false;
  let stallTimer = 0;
  let rejectStall;
  const stall = new Promise((_, reject) => {
    rejectStall = reject;
  });
  const bump = () => {
    clearTimeout(stallTimer);
    stallTimer = setTimeout(() => {
      if (!finished) rejectStall(new Error(`Spark ${Math.round(stallTimeout / 1000)}s 无进展`));
    }, stallTimeout);
  };

  const meshOptions = {
    paged: paged ?? false,
    onProgress: (event) => {
      bump();
      const total = event?.total || 0;
      const loaded = event?.loaded || 0;
      onProgress?.({ percent: total > 0 ? (loaded / total) * 100 : null, loaded, total });
    },
  };
  if (payload.blob) {
    meshOptions.fileBytes = await payload.blob.arrayBuffer();
    meshOptions.fileName = payload.filename;
  } else {
    meshOptions.url = payload.url;
  }

  let mesh = null;
  try {
    mesh = new SplatMesh(meshOptions);
    scene.add(mesh);
    bump();
    await Promise.race([mesh.initialized, stall]);
  } catch (err) {
    try {
      mesh?.dispose?.();
    } catch {
      /* 忽略 */
    }
    renderer.dispose();
    renderer.domElement.remove();
    throw err;
  } finally {
    finished = true;
    clearTimeout(stallTimer);
  }

  const box = mesh.getBoundingBox(true);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const validBox =
    Number.isFinite(box.min.x) && Number.isFinite(box.max.x) && size.x + size.y + size.z > 0;
  if (!validBox) {
    size.set(10, 10, 10);
    center.set(0, 0, 0);
  }
  const radius = Math.max(size.x, size.y, size.z) || 1;
  const vfov = THREE.MathUtils.degToRad(cam.fov);
  const homePos = new THREE.Vector3();
  const homeTarget = new THREE.Vector3();

  if (camera?.position && camera?.target) {
    homePos.set(...camera.position);
    homeTarget.set(...camera.target);
    if (camera.fov) cam.fov = camera.fov;
  } else {
    const fitH = size.y / (2 * Math.tan(vfov / 2));
    const fitW = Math.max(size.x, size.z) / (2 * Math.tan(vfov / 2) * cam.aspect);
    const dist = Math.max(fitH, fitW) * 1.4;
    const dir = new THREE.Vector3(0.52, 0.34, 0.78).normalize();
    homeTarget.copy(center);
    homePos.copy(center).addScaledVector(dir, dist);
  }

  cam.position.copy(homePos);
  cam.lookAt(homeTarget);
  cam.near = Math.max(radius / 400, 0.01);
  cam.far = radius * 200;
  cam.updateProjectionMatrix();

  const controls = new OrbitControls(cam, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.target.copy(homeTarget);
  controls.minDistance = Math.max(radius * 0.01, 0.01);
  controls.maxDistance = radius * 50;
  controls.maxPolarAngle = Math.PI * 0.95;
  controls.update();

  let firstFrame = false;
  renderer.setAnimationLoop(() => {
    controls.update();
    renderer.render(scene, cam);
    if (!firstFrame) {
      firstFrame = true;
      requestAnimationFrame(() => onLoaded?.());
    }
  });

  const onResize = () => {
    cam.aspect = window.innerWidth / window.innerHeight;
    cam.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', onResize);

  return {
    engine: 'spark',
    getCameraView: () => ({
      position: cam.position.toArray(),
      target: controls.target.toArray(),
      fov: cam.fov,
    }),
    resetCamera: () => {
      cam.position.copy(homePos);
      controls.target.copy(homeTarget);
      cam.updateProjectionMatrix();
      controls.update();
    },
    destroy: () => {
      window.removeEventListener('resize', onResize);
      renderer.setAnimationLoop(null);
      try {
        controls.dispose();
      } catch {
        /* 忽略 */
      }
      try {
        mesh?.dispose?.();
      } catch {
        /* 忽略 */
      }
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

/** SuperSplat 后端：自托管 SuperSplat Viewer。 */
async function createSuperSplatBackend({ payload, settings, onProgress, onLoaded }) {
  await installSuperSplatCss();
  const { createViewer } = await import('../vendor/supersplat/index.js');

  let objectUrl = null;
  let contentUrl = payload.url;
  if (payload.blob) {
    objectUrl = URL.createObjectURL(payload.blob);
    contentUrl = objectUrl;
  }

  let viewer;
  try {
    viewer = await createViewer({
      container: document.body,
      contentUrl,
      contentFilename: payload.filename,
      posterUrl: payload.posterUrl,
      settings,
      ui: false,
      lang: 'zh-CN',
    });
  } catch (err) {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    throw err;
  }

  viewer.events.on('progress:changed', (p) => {
    if (typeof p === 'number' && Number.isFinite(p)) onProgress?.({ percent: p });
  });
  viewer.events.on('loaded:changed', (loaded) => {
    if (loaded) onLoaded?.();
  });
  if (viewer.state.loaded) onLoaded?.();

  return {
    engine: 'supersplat',
    getCameraView: () => {
      const cam = viewer.cameraManager?.camera;
      if (!cam) return null;
      const target = cam.position.clone();
      cam.calcFocusPoint(target);
      return {
        position: cam.position.toArray(),
        target: target.toArray(),
        fov: cam.fov,
      };
    },
    resetCamera: () => {
      try {
        viewer.resetCamera();
      } catch {
        /* 未加载完成时忽略 */
      }
    },
    destroy: () => {
      try {
        viewer.destroy();
      } catch {
        /* 忽略 */
      }
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    },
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
    paged = false,
    stallTimeout = 60000,
    engine: engineOption,
  } = options;

  installStyle();

  const query = new URLSearchParams(location.search);
  const engineName = String(query.get('engine') || engineOption || 'auto').toLowerCase();
  const engine = ['auto', 'spark', 'supersplat'].includes(engineName) ? engineName : 'auto';
  const noCache = query.has('nocache');

  // 官方源失败（尤其 429）时的自动回退：CORS Worker。
  // 部署后把 HF_PROXY_DEFAULT 改成 Worker 地址，或运行时用 ?proxy= 覆盖。
  const proxyBase = String(options.proxyUrl || query.get('proxy') || HF_PROXY_DEFAULT || '').trim();
  const proxyOnly = query.has('proxyonly') || query.get('source') === 'proxy';
  const proxyUrl =
    proxyBase && isHttpUrl(proxyBase) && isHttpUrl(contentUrl)
      ? `${proxyBase}${proxyBase.includes('?') ? '&' : '?'}url=${encodeURIComponent(contentUrl)}`
      : null;
  const sources = proxyUrl ? (proxyOnly ? [proxyUrl] : [contentUrl, proxyUrl]) : [contentUrl];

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

  const context = document.createElement('div');
  context.className = 'sr-splat-context';
  const contextTitle = document.createElement('strong');
  contextTitle.textContent = title;
  const contextCredit = document.createElement('small');
  contextCredit.textContent = attribution;
  context.append(contextTitle, contextCredit);
  document.body.appendChild(context);

  const hint = document.createElement('div');
  hint.className = 'sr-splat-hint is-hidden';
  const isTouchUi = navigator.maxTouchPoints > 0 || window.matchMedia?.('(pointer: coarse)').matches;
  hint.textContent = isTouchUi
    ? '单指拖动旋转 · 双指缩放 / 平移'
    : '拖拽旋转 · 滚轮缩放 · 右键平移';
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

  let backend = null;
  let lastProgressAt = 0;
  let readySent = false;
  let progress = 0;
  let downloadAbort = null;
  let approxTimer = 0;
  let lastApproxAt = 0;

  const stopApprox = () => {
    if (approxTimer) {
      clearInterval(approxTimer);
      approxTimer = 0;
    }
  };

  // 未知总大小或 paged 流式时给一个渐近的「大概进度」，真实进度到达后立即让位。
  const startApprox = (label = '正在拉取点云') => {
    if (approxTimer || readySent) return;
    let last = performance.now();
    approxTimer = setInterval(() => {
      if (readySent) {
        stopApprox();
        return;
      }
      const now = performance.now();
      const dt = Math.max(0.1, (now - last) / 1000);
      last = now;
      progress = Math.min(92, progress + (92 - progress) * (1 - Math.exp(-dt / 18)));
      overlay.classList.remove('is-indeterminate');
      bar.style.width = `${progress.toFixed(1)}%`;
      if (now - lastApproxAt > 500) {
        lastApproxAt = now;
        status.textContent = `${label} · 约 ${Math.round(progress)}%${sizeLabel ? `（约 ${sizeLabel}）` : ''}`;
        post('progress', `${label} 约 ${Math.round(progress)}%`);
      }
    }, 500);
  };

  const markReady = () => {
    if (readySent) return;
    readySent = true;
    stopApprox();
    progress = 100;
    bar.style.width = '100%';
    error.classList.remove('is-on');
    overlay.classList.add('is-done');
    reset.classList.add('is-on');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      post('ready');
      hint.classList.remove('is-hidden');
    }));
    setTimeout(() => overlay.remove(), 700);
  };

  const showError = (message) => {
    stopApprox();
    overlay.classList.add('is-done');
    error.classList.add('is-on');
    if (message) error.querySelector('p').textContent = message;
    post('progress', '点云加载失败');
  };

  const slowTimer = setTimeout(() => {
    if (progress <= 0 && !readySent) {
      status.textContent = `网络较慢，正在拉取点云${sizeLabel ? `（约 ${sizeLabel}）` : ''}…`;
    }
  }, 20000);

  let failTimer = 0;

  const updateProgress = (p, label) => {
    progress = Math.max(progress, Math.min(100, p));
    overlay.classList.remove('is-indeterminate');
    bar.style.width = `${progress.toFixed(1)}%`;
    const now = performance.now();
    if (now - lastProgressAt > 320) {
      lastProgressAt = now;
      status.textContent = label ?? (progress >= 99.5
        ? '点云就位，正在排布高斯…'
        : `正在加载高斯点云 · ${progress.toFixed(0)}%${sizeLabel ? `（约 ${sizeLabel}）` : ''}`);
      post('progress', `正在加载高斯点云 ${Math.round(progress)}%`);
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

    if (camera) baseSettings.cameras = [{ initial: camera }];

    let payload = {
      url: contentUrl,
      filename: filenameFromUrl(contentUrl),
      blob: null,
      posterUrl,
    };

    // 流式（paged）场景交给 Spark 自己按块拉取，不做整包分块下载。
    if (parallel && !paged && isHttpUrl(contentUrl)) {
      if (!noCache) {
        status.textContent = '正在检查本地缓存…';
        const cached = await readCachedBlob(contentUrl);
        if (cached) {
          payload = {
            url: null,
            filename: filenameFromUrl(contentUrl),
            blob: cached,
            posterUrl,
          };
          progress = 100;
          bar.style.width = '100%';
          overlay.classList.remove('is-indeterminate');
          status.textContent = '已读取本地缓存点云，正在排布高斯…';
          post('progress', '已读取本地缓存点云');
        }
      }

      if (!payload.blob) {
        downloadAbort = new AbortController();
        status.textContent = `正在分块下载点云${sizeLabel ? `（约 ${sizeLabel}）` : ''}…`;
        post('progress', '正在分块下载高斯点云');
        try {
          const concurrency = window.matchMedia('(pointer: coarse)').matches ? 3 : 4;
          const result = await downloadByRanges(sources, {
            signal: downloadAbort.signal,
            concurrency,
            onProgress: (loaded, total) => {
              stopApprox();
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
            payload = { url: null, filename: result.filename, blob: result.blob, posterUrl };
            void writeCachedBlob(contentUrl, result.blob);
            status.textContent = '点云已下载，正在排布高斯…';
            post('progress', '点云已下载，正在排布高斯');
          }
        } catch (err) {
          if (!downloadAbort.signal.aborted) {
            console.warn('[skyroam] 分块下载失败，回退单连接下载', err);
            if (proxyUrl) {
              payload = { ...payload, url: proxyUrl };
              status.textContent = '官方源失败，正在通过 Worker 代理下载…';
              post('progress', '正在通过代理下载点云');
            } else {
              status.textContent = err?.status === 429
                ? 'Hugging Face 限流（429），正在回退单连接…'
                : '分块下载失败，正在回退普通下载…';
            }
          }
        }
      }
    }

    const ext = extensionOf(payload.url || contentUrl, payload.filename);
    const order = engineOrder(engine, ext);
    let attempt = 0;

    // 整包已下载时只需显示解析；否则（直链 / paged 流式）先给近似进度。
    if (paged || !payload.blob) {
      startApprox(paged ? '正在流式拉取点云' : '正在拉取点云');
    }

    const resetFailTimer = () => {
      clearTimeout(failTimer);
      failTimer = window.setTimeout(() => {
        if (!readySent) showError(`点云加载超时${sizeLabel ? `（约 ${sizeLabel}）` : ''}，请检查网络后重试。`);
      }, 240000);
    };

    const handleProgress = ({ percent, loaded = 0, total = 0 }) => {
      resetFailTimer();
      if (typeof percent === 'number' && Number.isFinite(percent)) {
        stopApprox();
        updateProgress(
          percent,
          payload.blob ? '点云已下载，正在解析并排布高斯…' : undefined,
        );
      } else if (total > 0) {
        stopApprox();
        updateProgress((loaded / total) * 100);
      } else if (loaded > 0) {
        status.textContent = `正在拉取点云 · 已接收 ${formatMB(loaded)}`;
        post('progress', `正在拉取点云 已接收 ${formatMB(loaded)}`);
      }
    };

    const startBackend = async () => {
      if (attempt >= order.length) {
        showError(`3DGS 加载失败${sizeLabel ? `（约 ${sizeLabel}）` : ''}，请检查网络后重试。`);
        return;
      }
      const name = order[attempt++];
      status.textContent = name === 'spark' ? '正在启动 Spark 渲染器…' : '正在启动 SuperSplat 渲染器…';
      post('progress', name === 'spark' ? '正在启动 Spark 渲染器' : '正在启动 SuperSplat 渲染器');
      try {
        backend = name === 'spark'
          ? await createSparkBackend({ payload, camera, paged, stallTimeout, onProgress: handleProgress, onLoaded: markReady })
          : await createSuperSplatBackend({ payload, settings: baseSettings, onProgress: handleProgress, onLoaded: markReady });
        window.__srBackend = backend;
        window.__srEngine = name;
        console.info(`[skyroam] 3DGS 引擎：${name}`);
      } catch (err) {
        console.warn(`[skyroam] ${name} 加载失败，尝试备用引擎`, err?.message ?? String(err));
        try {
          backend?.destroy?.();
        } catch {
          /* 忽略 */
        }
        backend = null;
        if (attempt < order.length) {
          progress = 0;
          bar.style.width = '0%';
          overlay.classList.remove('is-done');
          overlay.classList.remove('is-indeterminate');
          status.textContent = `${name === 'spark' ? 'Spark' : 'SuperSplat'} 加载失败，正在切换备用引擎…`;
          post('progress', '正在切换备用引擎');
          await startBackend();
        } else {
          showError(`3DGS 加载失败：${err?.message ?? err}`);
        }
      }
    };

    resetFailTimer();

    await startBackend();
  } catch (err) {
    clearTimeout(slowTimer);
    clearTimeout(failTimer);
    console.error('[skyroam] 3DGS viewer 初始化失败', err);
    showError(`3DGS 渲染器初始化失败：${err?.message ?? err}`);
  }

  reset.addEventListener('click', () => {
    try {
      backend?.resetCamera?.();
    } catch {
      /* 未加载完成时忽略 */
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') post('exit');
  });

  window.addEventListener('pagehide', () => {
    stopApprox();
    try {
      downloadAbort?.abort();
    } catch {
      /* 忽略 */
    }
    try {
      backend?.destroy?.();
    } catch {
      /* 销毁失败无需处理 */
    }
  });
}
