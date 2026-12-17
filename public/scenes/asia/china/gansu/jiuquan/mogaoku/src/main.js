// 藻井星河 · 主程序：时间轴、镜头、后期、交互
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clamp, smoothstep, smootherstep, lerp } from './util.js';
import { buildTextures } from './textures.js';
import { buildCliff } from './cliff.js';
import { buildSky } from './sky.js';
import { buildCave } from './cave.js';
import { buildApsaras } from './apsaras.js';
import { Soundscape } from './audio.js';

const params = new URLSearchParams(location.search);
const isRender = params.get('render') === '1';
const T_END = 60;

const prog = (v) => { try { window.__skyroamProgress && window.__skyroamProgress(v); } catch (e) {} };

if (isRender) document.documentElement.classList.add('render');
document.documentElement.classList.add('loading-now');

let renderer, scene, camera, composer, bloom, gradePass;
let cliff, sky, cave, apsaras, audio;
let ready = false;
let time = isRender ? clamp(parseFloat(params.get('t') || '0'), 0, T_END) : 0;
let playing = true;
let mode = 'film';
let lastFrame = performance.now();
let subEl, titleEl, seekEl, timeEl, playBtn, soundBtn, exploreBtn, subBox;
const BELLS = [{ t: 8.8, f: 146.8 }, { t: 19.0, f: 174.6 }, { t: 37.6, f: 196.0 }, { t: 48.4, f: 130.8 }, { t: 55.2, f: 220.0 }];

// ——— 字幕 ———
const SUBS = [
  { a: .8, b: 4.9, t: '入夜后的敦煌，是这段场景的想象开篇' },
  { a: 5.6, b: 9.6, t: '沿着崖壁，镜头靠近一处窟口' },
  { a: 10.8, b: 14.8, t: '进入洞窟，视线抬向覆斗形窟顶' },
  { a: 15.6, b: 20.7, t: '藻井、佛龛与壁面以程序化方式呈现' },
  { a: 37.8, b: 44.4, t: '镜头停在藻井下，观察色彩与纹样' },
  { a: 50.4, b: 58.6, t: '场景中的星空与窟内光线均为艺术化设计' }
];
let lastSub = null;

// ——— 镜头关键帧 ———
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const EXT = [
  { t: 0, p: V3(58, 30, 205), q: V3(0, 29, -20), fov: 50 },
  { t: 6, p: V3(44, 22, 142), q: V3(0, 22, -16), fov: 49 },
  { t: 12, p: V3(23, 10.5, 62), q: V3(0, 10, 0), fov: 48 },
  { t: 17, p: V3(7.5, 5, 28), q: V3(0, 4, 0), fov: 47 },
  { t: 21, p: V3(0.2, 2.35, 6.5), q: V3(0, 1.9, 0), fov: 46 }
];
const INT = [
  { t: 21, p: V3(0.2, 2.35, 6.5), q: V3(0, 1.9, 0), fov: 46 },
  { t: 22.6, p: V3(0.05, 1.8, 2.2), q: V3(0, 1.6, -6), fov: 48 },
  { t: 24.2, p: V3(0, 1.6, -2.6), q: V3(0, 1.5, -12), fov: 50 },
  { t: 26.2, p: V3(0.05, 1.62, -6.4), q: V3(0, 1.75, -13), fov: 52 },
  { t: 28.6, p: V3(0.25, 1.7, -8.2), q: V3(0, 1.95, -13), fov: 52 },
  { t: 30.4, p: V3(0.4, 1.78, -8.8), q: V3(-3.9, 2.15, -9.4), fov: 52 },
  { t: 32.6, p: V3(0.3, 2.0, -8.6), q: V3(0, 5.9, -9.2), fov: 52 },
  { t: 35.5, p: V3(0.1, 3.1, -8.8), q: V3(0, 7.0, -9), fov: 53 },
  { t: 37, p: V3(0, 3.55, -8.6), q: V3(0, 7.03, -9), fov: 54 }
];
const ASC = [];

function sampleKeys(keys, t) {
  t = clamp(t, keys[0].t, keys[keys.length - 1].t);
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1].t) i++;
  const a = keys[i], b = keys[i + 1];
  const u = clamp((t - a.t) / Math.max(.0001, b.t - a.t), 0, 1);
  const e = smootherstep(0, 1, u);
  return {
    p: a.p.clone().lerp(b.p, e),
    q: a.q.clone().lerp(b.q, e),
    fov: lerp(a.fov, b.fov, e)
  };
}

function orbitCam(t) {
  const u = (t - 37) / 11;
  const ang = u * 1.15;
  return {
    p: V3(Math.sin(ang) * .4, 3.55 + .1 * Math.sin(u * Math.PI), -9 + Math.cos(ang) * .4),
    q: V3(0, 7.03, -9),
    fov: 54 + Math.sin(u * Math.PI) * 2
  };
}

function cameraAt(t) {
  if (t < 21) return sampleKeys(EXT, t);
  if (t < 37) return sampleKeys(INT, t);
  if (t < 48) return orbitCam(t);
  return sampleKeys(ASC, t);
}

function setupAsc() {
  const o = orbitCam(48);
  ASC.length = 0;
  ASC.push({ t: 48, p: o.p.clone(), q: o.q.clone(), fov: o.fov });
  ASC.push({ t: 49.2, p: V3(.2, 5.8, -8.9), q: V3(0, 8.6, -9), fov: 58 });
  ASC.push({ t: 50.2, p: V3(0, 7.8, -9), q: V3(0, 13.5, -9), fov: 62 });
  ASC.push({ t: 51.6, p: V3(0, 11, -9), q: V3(0, 32, -17), fov: 60 });
  ASC.push({ t: 53.6, p: V3(0, 17, -9), q: sky.dipperCenterWorld.clone(), fov: 56 });
  ASC.push({ t: 57, p: V3(0, 23, -9), q: sky.dipperCenterWorld.clone(), fov: 52 });
  ASC.push({ t: 60, p: V3(0, 27, -9), q: sky.dipperCenterWorld.clone(), fov: 50 });
}

// ——— 后期调色 ———
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) }
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `
    varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uTime; uniform vec2 uRes;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 p = vUv - .5;
      float vig = smoothstep(.92, .28, length(p * vec2(1.18, 1.0)));
      c.rgb *= mix(.55, 1.0, vig);
      c.rgb *= vec3(1.045, 1.0, .94);
      c.rgb += vec3(.010, .004, .001) * (1.0 - vig);
      float grain = (hash(vUv * uRes + fract(uTime)) - .5) * .010;
      c.rgb += grain;
      gl_FragColor = c;
    }`
};

async function initScene() {
  prog(12);
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: isRender });
  renderer.setPixelRatio(isRender ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.id = 'gl';
  document.getElementById('stage').appendChild(renderer.domElement);
  renderer.domElement.style.touchAction = 'none';

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05060a);
  scene.fog = new THREE.FogExp2(0x0b0a0d, .0017);

  camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, .05, 2600);

  // 月夜光
  const moon = new THREE.DirectionalLight(0xa9c0df, 2.1);
  moon.position.set(40, 18, 70);
  moon.target.position.set(0, 1.6, -5);
  scene.add(moon.target);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  moon.shadow.camera.left = -24;
  moon.shadow.camera.right = 24;
  moon.shadow.camera.top = 28;
  moon.shadow.camera.bottom = -12;
  moon.shadow.camera.near = 1;
  moon.shadow.camera.far = 160;
  moon.shadow.bias = -.0006;
  moon.shadow.normalBias = .03;
  scene.add(moon);
  const hemi = new THREE.HemisphereLight(0x1b2740, 0x2b1e15, .6);
  scene.add(hemi);
  const amb = new THREE.AmbientLight(0x3a2b22, .16);
  scene.add(amb);

  await tick();
  prog(34);
  const T = buildTextures();
  window.__tex = T;
  await tick();
  prog(58);
  sky = buildSky();
  scene.add(sky.group);
  cliff = buildCliff(T);
  scene.add(cliff.group);
  await tick();
  prog(76);
  cave = buildCave(T);
  scene.add(cave.group);
  apsaras = buildApsaras();
  apsaras.setBowlTargets(sky.bowlWorld);
  scene.add(apsaras.group);

  setupAsc();

  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), .66, .6, .66);
  composer.addPass(bloom);
  gradePass = new ShaderPass(GradeShader);
  gradePass.uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
  composer.addPass(gradePass);
  composer.addPass(new OutputPass());

  window.addEventListener('resize', onResize);
  setupUI();
  prog(92);
  await tick();
  ready = true;
}

function tick() {
  // iframe 或后台页里 rAF 可能被节流，用定时器兜底，保证 ready 不会卡住
  return new Promise(r => {
    let done = false;
    const fin = () => { if (!done) { done = true; r(); } };
    requestAnimationFrame(fin);
    setTimeout(fin, 60);
  });
}

function onResize() {
  if (!renderer) return;
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloom.setSize(w, h);
  gradePass.uniforms.uRes.value.set(w, h);
}

// ——— UI ———
function fmt(t) {
  const s = Math.floor(t);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function setSubtitle(t) {
  if (!subEl) return;
  let active = null;
  for (const s of SUBS) if (t >= s.a && t <= s.b) active = s;
  if (active) {
    if (lastSub !== active.t) { subEl.textContent = active.t; lastSub = active.t; }
    const op = smoothstep(active.a, active.a + .55, t) * (1 - smoothstep(active.b - .65, active.b, t));
    subEl.style.opacity = String(op);
  } else {
    subEl.style.opacity = '0';
    if (lastSub !== null) { lastSub = null; }
  }
  const titleOn = smoothstep(55.0, 57.2, t);
  if (titleEl) titleEl.style.opacity = String(titleOn * (mode === 'film' ? 1 : 0));
}

function setupUI() {
  subEl = document.getElementById('sub');
  titleEl = document.getElementById('title');
  subBox = document.getElementById('subbox');
  seekEl = document.getElementById('seek');
  timeEl = document.getElementById('clock');
  playBtn = document.getElementById('play');
  soundBtn = document.getElementById('sound');
  exploreBtn = document.getElementById('explore');

  playBtn.addEventListener('click', () => {
    if (mode === 'explore') return;
    if (time >= T_END - .02) time = 0;
    playing = !playing;
    playBtn.textContent = playing ? '暂停' : '播放';
    playBtn.setAttribute('aria-pressed', String(playing));
    playBtn.setAttribute('aria-label', playing ? '暂停影片' : '播放影片');
  });
  seekEl.addEventListener('input', () => {
    time = clamp(parseFloat(seekEl.value), 0, T_END);
    playing = false;
    playBtn.textContent = '播放';
    playBtn.setAttribute('aria-pressed', 'false');
    playBtn.setAttribute('aria-label', '播放影片');
    if (mode === 'film') renderFrame(time);
  });
  soundBtn.addEventListener('click', async () => {
    if (!audio) audio = new Soundscape();
    if (audio.on) {
      await audio.stop();
      soundBtn.textContent = '声音 关';
      soundBtn.classList.remove('on');
      soundBtn.setAttribute('aria-pressed', 'false');
    } else {
      await audio.start();
      soundBtn.textContent = '声音 开';
      soundBtn.classList.add('on');
      soundBtn.setAttribute('aria-pressed', 'true');
    }
  });
  exploreBtn.addEventListener('click', enterExplore);
  document.getElementById('backfilm').addEventListener('click', exitExplore);
  document.querySelectorAll('[data-preset]').forEach(btn => {
    btn.addEventListener('click', () => setPreset(btn.dataset.preset));
  });
  // 拖动转头
  const gl = renderer.domElement;
  let dragging = false, lx = 0, ly = 0;
  gl.addEventListener('pointerdown', e => {
    if (mode !== 'explore') return;
    dragging = true; lx = e.clientX; ly = e.clientY;
    gl.setPointerCapture(e.pointerId);
  });
  gl.addEventListener('pointermove', e => {
    if (!dragging || mode !== 'explore') return;
    const dx = e.clientX - lx, dy = e.clientY - ly;
    lx = e.clientX; ly = e.clientY;
    explore.yaw -= dx * .0032;
    explore.pitch = clamp(explore.pitch - dy * .0032, -1.35, 1.45);
    applyExploreRotation();
  });
  gl.addEventListener('pointerup', () => { dragging = false; });
  gl.addEventListener('pointercancel', () => { dragging = false; });
  gl.addEventListener('wheel', e => {
    if (mode !== 'explore') return;
    e.preventDefault();
    explore.fov = clamp(explore.fov + e.deltaY * .02, 32, 78);
    camera.fov = explore.fov;
    camera.updateProjectionMatrix();
  }, { passive: false });
}

const explore = { yaw: 0, pitch: 0, fov: 55, preset: '藻井' };
const PRESETS = {
  '藻井': { p: [0, 3.4, -9], t: [0, 7.02, -9] },
  '佛龛': { p: [0, 1.65, -10.3], t: [0, 2.25, -13.7] },
  '千佛': { p: [0.6, 1.7, -9], t: [-4, 2.3, -9.1] },
  '回望甬道': { p: [0, 1.65, -9.2], t: [0, 1.5, -5] }
};

function setPreset(name) {
  const pr = PRESETS[name] || PRESETS['藻井'];
  explore.preset = name;
  camera.position.set(...pr.p);
  const dir = new THREE.Vector3(...pr.t).sub(camera.position).normalize();
  explore.yaw = Math.atan2(-dir.x, -dir.z);
  explore.pitch = Math.asin(clamp(dir.y, -1, 1));
  explore.fov = name === '藻井' ? 62 : 58;
  camera.fov = explore.fov;
  camera.updateProjectionMatrix();
  applyExploreRotation();
  document.querySelectorAll('[data-preset]').forEach(b => b.classList.toggle('on', b.dataset.preset === name));
}

function applyExploreRotation() {
  camera.rotation.order = 'YXZ';
  camera.rotation.y = explore.yaw;
  camera.rotation.x = explore.pitch;
  camera.rotation.z = 0;
  camera.up.set(0, 1, 0);
}

function enterExplore() {
  if (mode === 'explore') return;
  mode = 'explore';
  playing = false;
  // 进洞看时保证洞内灯已亮、飞天还在藻井里
  time = Math.max(time, 28);
  playBtn.textContent = '播放';
  playBtn.setAttribute('aria-pressed', 'false');
  playBtn.setAttribute('aria-label', '播放影片');
  document.body.classList.add('exploring');
  titleEl.style.opacity = '0';
  subEl.style.opacity = '0';
  updateAll(time);
  setPreset('藻井');
}

function exitExplore() {
  if (mode !== 'explore') return;
  mode = 'film';
  playing = false;
  document.body.classList.remove('exploring');
  playBtn.textContent = '播放';
  playBtn.setAttribute('aria-pressed', 'false');
  playBtn.setAttribute('aria-label', '播放影片');
  renderFrame(time);
}

// ——— 每帧状态 ———
function updateAll(t) {
  if (mode === 'film') {
    const c = cameraAt(t);
    camera.position.copy(c.p);
    camera.up.set(0, 1, 0);
    camera.lookAt(c.q);
    camera.fov = c.fov;
    camera.updateProjectionMatrix();
  }
  sky.update(t);
  cliff.update(t);
  cave.update(t);
  apsaras.update(t, camera);
  setSubtitle(t);
  if (seekEl && document.activeElement !== seekEl) seekEl.value = String(t);
  if (timeEl) timeEl.textContent = fmt(t);
  if (playBtn && mode === 'film') playBtn.textContent = playing ? '暂停' : (t >= T_END - .02 ? '重播' : '播放');
  if (gradePass) {
    gradePass.uniforms.uTime.value = t;
    bloom.strength = .66 + .1 * smoothstep(37, 48, t);
  }
}

function renderFrame(t) {
  updateAll(t);
  composer.render();
}

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(.05, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  if (isRender) return;
  if (mode === 'film' && playing) {
    const prev = time;
    time += dt;
    if (time >= T_END) { time = T_END; playing = false; }
    if (audio && audio.on) {
      for (const b of BELLS) if (prev < b.t && time >= b.t) audio.bell(b.f);
      audio.update(dt, playing);
    }
  }
  updateAll(time);
  composer.render();
}

// ——— 对外接口 ———
window.renderAt = function (t) {
  if (!ready) return;
  time = clamp(Number(t) || 0, 0, T_END);
  playing = false;
  mode = 'film';
  document.body.classList.remove('exploring');
  renderFrame(time);
  return time;
};
window.getFilmTime = () => time;

async function boot() {
  const loading = document.getElementById('loading');
  const t0 = performance.now();
  loading.classList.add('show');
  await new Promise(r => setTimeout(r, 60));
  try {
    await initScene();
    renderFrame(0);
    prog(100);
    window.__ready = true;
    const minShow = isRender ? 0 : 1300;
    const wait = Math.max(0, minShow - (performance.now() - t0));
    if (wait) await new Promise(r => setTimeout(r, wait));
    document.documentElement.classList.remove('loading-now');
    if (isRender) {
      loading.classList.remove('show');
    } else {
      loading.style.opacity = '0';
      setTimeout(() => loading.classList.remove('show'), 760);
    }
  } catch (err) {
    loading.innerHTML = `<div class="loadfail">开窟失败</div><pre>${String(err && err.stack || err)}</pre>`;
    console.error(err);
    return;
  }
  if (isRender) {
    setupAsc();
    renderFrame(time);
    renderFrame(time);
    window.__dbg = { renderer, scene, camera, composer, cliff, sky, cave, apsaras };
    document.title = 'READY calls=' + renderer.info.render.calls + ' tri=' + renderer.info.render.triangles + ' size=' + renderer.domElement.width + 'x' + renderer.domElement.height;
  } else {
    lastFrame = performance.now();
    requestAnimationFrame(loop);
    document.title = '藻井星河';
  }
}

window.addEventListener('resize', () => {
  if (ready) onResize();
});

boot();
