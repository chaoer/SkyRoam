import * as THREE from 'three';
import { buildWorld } from './world.js';
import { Roam, STOPS, CAPTIONS } from './roam.js';

const app = document.getElementById('app');
const prog = (v) => { try { window.__skyroamProgress && window.__skyroamProgress(v); } catch (e) {} };
prog(14);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const fovFor = (a) => (a < 0.85 ? 66 : a < 1.2 ? 58 : 52);
const camera = new THREE.PerspectiveCamera(fovFor(innerWidth / innerHeight), innerWidth / innerHeight, 0.1, 500);

/* 环境反射：用天空渐变做 IBL */
{
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const cv = document.createElement('canvas');
  cv.width = 16; cv.height = 256;
  const g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#9dbcd2'); gr.addColorStop(0.5, '#dfe6e6'); gr.addColorStop(0.56, '#efe9dc');
  gr.addColorStop(1, '#6d675c');
  g.fillStyle = gr; g.fillRect(0, 0, 16, 256);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16),
    new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide }));
  envScene.add(s);
  scene.environment = pmrem.fromScene(envScene, 0.02).texture;
  pmrem.dispose();
}

const world = buildWorld(scene, renderer);
prog(72);
const roam = new Roam(camera, renderer.domElement, world.colliders);

/* ---------- UI ---------- */
const $ = (id) => document.getElementById(id);
const fill = $('fill'), stopsEl = $('stops'), caption = $('caption');
const hourEl = $('hour'), hourv = $('hourv'), speedEl = $('speed');
const playBtn = $('play'), freeBtn = $('freeBtn'), helpEl = $('help');
const rail = $('rail');

const N = STOPS.length;
function jumpToStop(stop) {
  roam.jumpTo(stop.i / roam.lastIndex, 2.4);
  const activeStop = stopEls[STOPS.indexOf(stop)];
  if (activeStop && stopsEl.scrollWidth > stopsEl.clientWidth) {
    const targetLeft = activeStop.offsetLeft + activeStop.offsetWidth / 2 - stopsEl.clientWidth / 2;
    stopsEl.scrollTo({ left: targetLeft, behavior: 'smooth' });
  }
  roam.finished = false;
  if (roam.paused) roam.togglePause();
}
STOPS.forEach((s) => {
  const el = document.createElement('span');
  el.textContent = s.name;
  el.addEventListener('click', () => jumpToStop(s));
  stopsEl.appendChild(el);
  const dot = document.createElement('b');
  dot.style.left = (s.i / roam.lastIndex * 100) + '%';
  dot.addEventListener('click', () => jumpToStop(s));
  rail.appendChild(dot);
});
const stopEls = [...stopsEl.children], dots = [...rail.querySelectorAll('b')];

function fmt(h) {
  const hh = Math.floor(h), mm = Math.round((h - hh) * 60);
  return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
}
hourEl.addEventListener('input', () => {
  world.setHour(parseFloat(hourEl.value));
  hourv.textContent = fmt(parseFloat(hourEl.value));
});
speedEl.addEventListener('input', () => { roam.speed = parseFloat(speedEl.value); });
playBtn.addEventListener('click', () => roam.togglePause());
roam.onPause = (p) => { playBtn.textContent = p ? '继 续' : '暂 停'; };
const fadeEl = document.getElementById('fade');
let restarting = false;
function restartTour() {
  if (restarting) return;
  restarting = true;
  fadeEl.style.opacity = '1';
  setTimeout(() => {
    roam.u = 0;
    roam.finished = false;
    roam.paused = false;
    roam.yaw = roam.pitch = 0;
    playBtn.textContent = '暂 停';
    requestAnimationFrame(() => { fadeEl.style.opacity = '0'; restarting = false; });
  }, 1250);
}
roam.onFinish = () => {
  playBtn.textContent = '再 游 一 次';
  setTimeout(() => { if (roam.finished && !roam.paused) restartTour(); }, 2600);
};
playBtn.addEventListener('click', () => { if (roam.finished) restartTour(); });

freeBtn.addEventListener('click', () => {
  roam.setFree(!roam.free);
  freeBtn.textContent = roam.free ? '回 到 漫 游' : '自 由 漫 游';
  helpEl.classList.toggle('on', roam.free);
});
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyF') { roam.setFree(!roam.free); freeBtn.textContent = roam.free ? '回 到 漫 游' : '自 由 漫 游'; helpEl.classList.toggle('on', roam.free); }
  if (e.code === 'KeyH') helpEl.classList.toggle('on');
});
// 药剂：点击“再游一次”

let capIdx = -1;
let lastActiveStop = -1;
function updateCaption(u) {
  let idx = -1;
  for (let i = 0; i < CAPTIONS.length; i++) {
    const [a, b] = CAPTIONS[i];
    if (u >= a && u < b) { idx = i; break; }
  }
  if (idx === capIdx) return;
  capIdx = idx;
  if (idx < 0) { caption.classList.remove('on'); return; }
  caption.querySelector('h2').textContent = CAPTIONS[idx][2];
  caption.querySelector('p').textContent = CAPTIONS[idx][3];
  caption.classList.remove('on');
  void caption.offsetWidth;
  caption.classList.add('on');
}

function updateUI() {
  const u = roam.free ? roam.u : roam.u;
  fill.style.width = (u * 100) + '%';
  let active = 0;
  STOPS.forEach((s, i) => { if (u >= s.i / roam.lastIndex - 0.02) active = i; });
  stopEls.forEach((el, i) => el.classList.toggle('on', i === active));
  dots.forEach((el, i) => el.classList.toggle('on', i === active));
  if (active !== lastActiveStop) {
    lastActiveStop = active;
    const activeStop = stopEls[active];
    if (activeStop && stopsEl.scrollWidth > stopsEl.clientWidth) {
      const targetLeft = activeStop.offsetLeft + activeStop.offsetWidth / 2 - stopsEl.clientWidth / 2;
      stopsEl.scrollTo({ left: targetLeft, behavior: 'smooth' });
    }
  }
  updateCaption(u);
}

/* ---------- 交互与循环 ---------- */
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.fov = fovFor(camera.aspect);
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  world.pond.resize(innerWidth, innerHeight);
});

const clock = new THREE.Clock();
let t = 0;
const startedAt = performance.now();
let frameCount = 0;
function frame() {
  const rawDt = clock.getDelta();
  const dt = Math.min(rawDt, 0.05);
  t += dt;
  roam.update(Math.min(rawDt, 0.5));
  world.update(t, dt);
  renderer.render(scene, camera);
  updateUI();
  if (frameCount === 0) {
    // 正常情况下同步首帧已经宣布 ready；这里只补进度
    prog(100);
  }
  if (frameCount === 1) {
    const wait = Math.max(0, 1200 - (performance.now() - startedAt));
    setTimeout(() => {
      document.getElementById('loading').classList.add('done');
    }, wait);
  }
  frameCount++;
  requestAnimationFrame(frame);
}

// URL 调试参数：?t=0.46&hour=9&still=1
const q = new URLSearchParams(location.search);
if (q.has('yaw')) roam.yaw = parseFloat(q.get('yaw'));
if (q.has('t')) { roam.u = parseFloat(q.get('t')); roam.paused = q.has('still'); roam.apply(0); }
if (q.has('hour')) { const h = parseFloat(q.get('hour')); hourEl.value = h; hourv.textContent = fmt(h); world.setHour(h); }
if (q.has('free')) { roam.setFree(true); }
window.__scene = { scene, camera, roam, world, renderer };

// 先同步渲染一帧并宣布就绪：即使被嵌入后 rAF 被节流，宿主也能收到 ready
renderer.render(scene, camera);
updateUI();
window.__ready = true;
prog(100);
// 即使 rAF 被节流，也保证载入层会退场
setTimeout(() => document.getElementById('loading').classList.add('done'), 1500);
frame();
