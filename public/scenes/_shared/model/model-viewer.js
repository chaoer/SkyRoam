/**
 * SkyRoam 网格模型场景共享查看器。
 * 加载 glTF/GLB（支持 meshopt + WebP 纹理），自动取景、环绕控制、海报过渡与宿主协议。
 */
import * as THREE from 'three';
import { OrbitControls } from '../vendor/controls/OrbitControls.js';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/libs/meshopt_decoder.module.js';

const STYLE_ID = 'sr-model-style';

const CSS = `
.sr-model-overlay{position:fixed;inset:0;z-index:50;display:flex;align-items:flex-end;
  background:#05070c;transition:opacity .6s ease;overflow:hidden}
.sr-model-overlay.is-done{opacity:0;pointer-events:none}
.sr-model-poster{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;
  filter:saturate(1.05) brightness(.86);transform:scale(1.02)}
.sr-model-shade{position:absolute;inset:0;
  background:linear-gradient(180deg,rgba(5,7,12,.1) 0%,rgba(5,7,12,.35) 45%,rgba(5,7,12,.92) 100%)}
.sr-model-copy{position:relative;width:100%;max-width:760px;padding:0 32px 44px;color:#f2f5f8;
  font-family:"PingFang SC","Microsoft YaHei",system-ui,sans-serif}
.sr-model-kicker{font-size:11px;letter-spacing:.32em;color:#7fe3d4;margin-bottom:10px}
.sr-model-copy h1{margin:0;font-size:clamp(26px,4vw,44px);font-weight:600;letter-spacing:.04em;
  text-shadow:0 2px 18px rgba(0,0,0,.6)}
.sr-model-copy p{margin:8px 0 22px;font-size:13px;color:rgba(235,242,248,.72);letter-spacing:.08em}
.sr-model-progress{position:relative;height:2px;width:min(420px,72vw);background:rgba(255,255,255,.16);
  overflow:hidden;border-radius:2px}
.sr-model-progress i{display:block;height:100%;width:0;background:linear-gradient(90deg,#5fd0c7,#ffe6a8);
  transition:width .3s ease}
.sr-model-overlay.is-indeterminate .sr-model-progress i{width:34%;animation:sr-model-slide 1.4s ease-in-out infinite}
@keyframes sr-model-slide{0%{transform:translateX(-110%)}100%{transform:translateX(310%)}}
.sr-model-status{margin-top:12px;font-size:12px;color:rgba(235,242,248,.6);letter-spacing:.04em;
  font-variant-numeric:tabular-nums}
.sr-model-credit{position:absolute;right:18px;bottom:14px;font-size:10px;color:rgba(235,242,248,.42);
  letter-spacing:.05em;text-align:right;line-height:1.5}
.sr-model-context{position:fixed;left:16px;top:68px;z-index:40;max-width:min(360px,calc(100vw - 32px));
  padding:8px 12px;border:1px solid rgba(255,255,255,.14);border-radius:12px;background:rgba(8,12,20,.58);
  color:rgba(235,242,248,.82);font:12px/1.45 "PingFang SC","Microsoft YaHei",system-ui,sans-serif;
  letter-spacing:.04em;backdrop-filter:blur(8px);pointer-events:none}
.sr-model-context strong{display:block;color:#fff;font-size:13px;font-weight:600}
.sr-model-context small{display:block;color:rgba(235,242,248,.58);font-size:10px}
.sr-model-hint{position:fixed;left:16px;bottom:16px;z-index:40;
  padding:8px 12px;border-radius:999px;background:rgba(8,12,20,.62);color:rgba(235,242,248,.8);
  font:12px/1.4 "PingFang SC","Microsoft YaHei",system-ui,sans-serif;letter-spacing:.06em;
  backdrop-filter:blur(6px);pointer-events:none}
.sr-model-hint.is-hidden{opacity:1}
.sr-model-actions{position:fixed;right:16px;bottom:16px;z-index:40;display:flex;gap:8px;
  opacity:0;pointer-events:none;transition:opacity .5s ease}
.sr-model-actions.is-on{opacity:1;pointer-events:auto}
.sr-model-actions button{border:1px solid rgba(255,255,255,.18);background:rgba(8,12,20,.55);
  color:rgba(235,242,248,.82);border-radius:999px;padding:8px 14px;
  font:12px/1 "PingFang SC","Microsoft YaHei",system-ui,sans-serif;letter-spacing:.08em;cursor:pointer;
  backdrop-filter:blur(6px)}
.sr-model-actions button:hover{border-color:rgba(127,227,212,.6);color:#fff}
.sr-model-actions button[aria-pressed="true"]{border-color:rgba(127,227,212,.5);color:#bdf6ee}
@media (max-width:600px){
  .sr-model-context{left:max(12px,env(safe-area-inset-left,0px));top:max(56px,calc(env(safe-area-inset-top,0px) + 54px));max-width:calc(100vw - 24px)}
  .sr-model-hint{left:max(12px,env(safe-area-inset-left,0px));bottom:max(12px,env(safe-area-inset-bottom,0px));max-width:calc(100vw - 150px);font-size:11px}
  .sr-model-actions{right:max(12px,env(safe-area-inset-right,0px));bottom:max(12px,env(safe-area-inset-bottom,0px));gap:6px}
  .sr-model-actions button{padding:9px 10px;font-size:11px}
}
.sr-model-error{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;
  background:rgba(5,7,12,.92);color:#f2f5f8;font-family:"PingFang SC","Microsoft YaHei",system-ui,sans-serif}
.sr-model-error.is-on{display:flex}
.sr-model-error>div{max-width:420px;padding:0 28px;text-align:center}
.sr-model-error h2{margin:0 0 12px;font-size:20px;font-weight:600;letter-spacing:.04em}
.sr-model-error p{margin:0 0 22px;font-size:13px;line-height:1.8;color:rgba(235,242,248,.66)}
.sr-model-error button{border:1px solid rgba(127,227,212,.5);background:rgba(127,227,212,.1);
  color:#bdf6ee;border-radius:999px;padding:10px 22px;font:13px/1 inherit;letter-spacing:.1em;cursor:pointer}
`;

function installStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

export function mountModel(options) {
  const {
    id,
    url,
    posterUrl,
    title = '',
    subtitle = '',
    attribution = '',
    caption = '',
    autoRotate = true,
  } = options;

  installStyle();

  const container = document.getElementById('scene') ?? document.body;
  container.style.cssText += ';position:fixed;inset:0;overflow:hidden;background:radial-gradient(120% 90% at 50% 38%,#1b2737 0%,#0d1522 48%,#05070c 100%)';

  const overlay = document.createElement('div');
  overlay.className = 'sr-model-overlay is-indeterminate';
  overlay.innerHTML = `
    ${posterUrl ? `<img class="sr-model-poster" src="${posterUrl}" alt="">` : ''}
    <div class="sr-model-shade"></div>
    <div class="sr-model-copy">
      <div class="sr-model-kicker">实景网格 · 摄影测量</div>
      <h1>${title}</h1>
      <p>${subtitle}</p>
      <div class="sr-model-progress"><i></i></div>
      <div class="sr-model-status">正在读取模型…</div>
    </div>
    ${attribution ? `<div class="sr-model-credit">${attribution}</div>` : ''}
  `;
  document.body.appendChild(overlay);

  const bar = overlay.querySelector('.sr-model-progress i');
  const status = overlay.querySelector('.sr-model-status');

  const context = document.createElement('div');
  context.className = 'sr-model-context';
  const contextTitle = document.createElement('strong');
  contextTitle.textContent = title;
  const contextCredit = document.createElement('small');
  contextCredit.textContent = attribution;
  context.append(contextTitle, contextCredit);
  document.body.appendChild(context);

  const hint = document.createElement('div');
  hint.className = 'sr-model-hint is-hidden';
  const isTouchUi = navigator.maxTouchPoints > 0 || window.matchMedia?.('(pointer: coarse)').matches;
  hint.textContent = isTouchUi
    ? '单指拖动旋转 · 双指缩放 / 平移'
    : '拖拽旋转 · 滚轮缩放 · 右键平移';
  document.body.appendChild(hint);

  const actions = document.createElement('div');
  actions.className = 'sr-model-actions';
  actions.innerHTML = `
    <button type="button" data-act="rotate" aria-pressed="${autoRotate ? 'true' : 'false'}">自动旋转</button>
    <button type="button" data-act="reset">重置视角</button>
  `;
  document.body.appendChild(actions);

  const error = document.createElement('div');
  error.className = 'sr-model-error';
  error.innerHTML = `
    <div>
      <h2>模型加载失败</h2>
      <p>可能是网络中断或资源损坏，可以重试。</p>
      <button type="button">重试</button>
    </div>
  `;
  document.body.appendChild(error);
  error.querySelector('button').addEventListener('click', () => location.reload());

  const post = (type, label) => {
    if (window.parent === window) return;
    window.parent.postMessage(label ? { skyroam: type, id, label } : { skyroam: type, id }, '*');
  };

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.01, 2000);

  scene.add(new THREE.HemisphereLight(0xdfe9ff, 0x2b2118, 1.7));
  const key = new THREE.DirectionalLight(0xfff1dd, 2.6);
  key.position.set(6, 12, 8);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fb6ff, 0.9);
  rim.position.set(-8, 5, -7);
  scene.add(rim);
  const bounce = new THREE.DirectionalLight(0xffd9a8, 0.35);
  bounce.position.set(0, -6, 4);
  scene.add(bounce);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.autoRotate = autoRotate;
  controls.autoRotateSpeed = 0.55;
  controls.enablePan = true;
  controls.screenSpacePanning = true;
  controls.maxPolarAngle = Math.PI * 0.56;

  let modelRoot = null;
  let homePosition = new THREE.Vector3(8, 6, 12);
  let homeTarget = new THREE.Vector3();
  let readySent = false;
  let resetTween = 0;

  const markReady = () => {
    if (readySent) return;
    readySent = true;
    overlay.classList.add('is-done');
    actions.classList.add('is-on');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      post('ready');
      hint.classList.remove('is-hidden');
    }));
    setTimeout(() => overlay.remove(), 700);
  };

  const showError = (message) => {
    overlay.classList.add('is-done');
    error.classList.add('is-on');
    if (message) error.querySelector('p').textContent = message;
    post('progress', '模型加载失败');
  };

  const setLoading = (loaded, total) => {
    if (total > 0) {
      const p = Math.min(100, (loaded / total) * 100);
      overlay.classList.remove('is-indeterminate');
      bar.style.width = `${p.toFixed(1)}%`;
      status.textContent = `正在读取模型 · ${p.toFixed(0)}%`;
    } else {
      status.textContent = `正在读取模型 · ${(loaded / 1024 / 1024).toFixed(1)} MB`;
    }
  };

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);

  post('progress', '正在读取网格模型');
  loader.load(
    url,
    (gltf) => {
      modelRoot = gltf.scene;
      modelRoot.traverse((obj) => {
        if (obj.isMesh && obj.material) {
          const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const material of materials) {
            if (material.map) material.map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
            material.needsUpdate = true;
          }
        }
      });
      scene.add(modelRoot);

      const box = new THREE.Box3().setFromObject(modelRoot);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const radius = Math.max(size.x, size.y, size.z) || 1;
      const vfov = THREE.MathUtils.degToRad(camera.fov);
      const fitHeight = size.y / (2 * Math.tan(vfov / 2));
      const fitWidth = Math.max(size.x, size.z) / (2 * Math.tan(vfov / 2) * camera.aspect);
      const distance = Math.max(fitHeight, fitWidth) * 1.32;
      const dir = new THREE.Vector3(0.52, 0.34, 0.78).normalize();

      homeTarget.copy(center);
      homePosition.copy(center).addScaledVector(dir, distance);
      camera.position.copy(homePosition);
      camera.near = Math.max(radius / 400, 0.01);
      camera.far = radius * 120;
      camera.updateProjectionMatrix();
      controls.target.copy(center);
      controls.minDistance = radius * 0.9;
      controls.maxDistance = distance * 3.5;
      controls.update();

      markReady();
      setTimeout(() => { if (readySent && overlay.parentNode) overlay.remove(); }, 700);
    },
    (evt) => {
      setLoading(evt.loaded, evt.total);
      if (evt.total > 0) {
        post('progress', `正在读取网格模型 ${Math.round((evt.loaded / evt.total) * 100)}%`);
      }
    },
    (err) => {
      console.error('[skyroam] 模型加载失败', err);
      showError('模型加载失败，请检查网络后重试。');
    },
  );

  controls.addEventListener('start', () => {
    controls.autoRotate = false;
    actions.querySelector('[data-act="rotate"]').setAttribute('aria-pressed', 'false');
    resetTween = 0;
  });

  actions.addEventListener('click', (e) => {
    const act = e.target.closest('button')?.dataset.act;
    if (!act) return;
    if (act === 'rotate') {
      controls.autoRotate = !controls.autoRotate;
      e.target.closest('button').setAttribute('aria-pressed', String(controls.autoRotate));
    } else if (act === 'reset' && readySent) {
      controls.autoRotate = false;
      actions.querySelector('[data-act="rotate"]').setAttribute('aria-pressed', 'false');
      resetTween = performance.now();
    }
  });

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (resetTween) {
      const t = Math.min(1, (performance.now() - resetTween) / 650);
      const k = easeOutCubic(t);
      camera.position.lerpVectors(camera.position, homePosition, k * 0.22);
      controls.target.lerp(homeTarget, k * 0.22);
      if (t >= 1) {
        camera.position.copy(homePosition);
        controls.target.copy(homeTarget);
        resetTween = 0;
      }
    }
    controls.update(dt);
    renderer.render(scene, camera);
  });

  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', onResize);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') post('exit');
  });

  window.addEventListener('pagehide', () => {
    controls.dispose();
    renderer.setAnimationLoop(null);
    renderer.dispose();
    if (modelRoot) {
      modelRoot.traverse((obj) => {
        if (obj.isMesh) {
          obj.geometry?.dispose?.();
          const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const material of materials) material?.dispose?.();
        }
      });
    }
  });
}
