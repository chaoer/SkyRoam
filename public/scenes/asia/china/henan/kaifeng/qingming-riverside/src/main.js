// 清明上河 · 汴河 —— 场景入口与漫游
// 行走、乘船、过船、饮茶、全景与留画
import * as THREE from 'three';
import { buildWorld, BRIDGE, PIER } from './world.js';
import { buildRiver } from './river.js';
import { buildPeople } from './people.js';
import { buildRain } from './rain.js';
import { composePainting } from './scroll.js';
import { clamp, damp } from './util.js';

const ID = 'qingming-riverside';
const embedded = window.parent !== window;

function post(type, label) {
  if (!embedded) return;
  window.parent.postMessage(
    label ? { skyroam: type, id: ID, label } : { skyroam: type, id: ID },
    '*'
  );
}
post('progress', '正在营建汴河两岸…');

const isTouch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (isTouch) document.body.classList.add('touch');

const $ = (id) => document.getElementById(id);
const app = $('app');
const loadingEl = $('loading');

/* ---------------- 渲染器 ---------------- */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
} catch (err) {
  loadingEl.innerHTML = '<div class="zh" style="letter-spacing:.34em">此设备暂不支持 WebGL</div>';
  throw err;
}
const DPR = Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(DPR);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, 0.1, 700);
camera.rotation.order = 'YXZ';

/* ---------------- 环境反射 ---------------- */
{
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const cv = document.createElement('canvas');
  cv.width = 32;
  cv.height = 256;
  const g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#8fb0c4');
  gr.addColorStop(0.44, '#dfe2d6');
  gr.addColorStop(0.5, '#f3ecdb');
  gr.addColorStop(0.62, '#cfc8b5');
  gr.addColorStop(1, '#8f8a7c');
  g.fillStyle = gr;
  g.fillRect(0, 0, 32, 256);
  const ct = new THREE.CanvasTexture(cv);
  ct.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Mesh(
    new THREE.SphereGeometry(30, 16, 12),
    new THREE.MeshBasicMaterial({ map: ct, side: THREE.BackSide })
  );
  envScene.add(s);
  scene.environment = pmrem.fromScene(envScene, 0.02).texture;
  pmrem.dispose();
}

/* ---------------- 世界 ---------------- */
const world = buildWorld(scene, renderer, { low: isTouch });
const river = buildRiver(scene, renderer);
const people = buildPeople(scene);
const rain = buildRain(scene);
const seat = world.teaSeat;
world.setFocus(0, 0);

/* ---------------- 玩家与状态 ---------------- */
const player = {
  x: 27,
  z: -12.3,
  y: 0,
  yaw: 0,
  pitch: 0.075,
};
{
  const dx = -2 - player.x;
  const dz = -2.2 - player.z;
  player.yaw = Math.atan2(-dx, -dz);
}
player.y = world.heightAt(player.x, player.z);

let mode = 'walk'; // walk | boat | sit | pan | watch
const keys = new Set();
let stickX = 0, stickY = 0;
let bobT = 0, bobAmp = 0;
let dragId = null, lastPX = 0, lastPY = 0;
let watchT = 0, panT = 0;
let nearCache = null;
let teaLine = 0;
let passTarget = 20;

/* ---------------- 地形与碰撞 ---------------- */
function canStand(x, z) {
  if (Math.abs(x) <= BRIDGE.walkHalf && Math.abs(z) <= BRIDGE.zEnd + 0.05) return true;
  if (x > PIER.x0 + 0.45 && x < PIER.x1 - 0.45 && z > PIER.z1 - 0.15 && z < PIER.z0 + 0.55) return true;
  if (Math.abs(z) >= 10.35 && Math.abs(z) <= 30.6 && Math.abs(x) <= 88) return true;
  return false;
}
function blocked(x, z) {
  const R = 0.32;
  const cs = world.colliders;
  for (let i = 0; i < cs.length; i++) {
    const c = cs[i];
    if (x > c.x0 - R && x < c.x1 + R && z > c.z0 - R && z < c.z1 + R) return true;
  }
  return false;
}
function moveBy(dx, dz) {
  if (!dx && !dz) return;
  const ok = (x, z) => canStand(x, z) && !blocked(x, z);
  let nx = player.x + dx;
  let nz = player.z + dz;
  if (!ok(nx, nz)) {
    if (ok(nx, player.z)) nz = player.z;
    else if (ok(player.x, nz)) nx = player.x;
    else {
      nx = player.x;
      nz = player.z;
    }
  }
  player.x = nx;
  player.z = nz;
}

/* ---------------- UI 引用 ---------------- */
const btnRain = $('btnRain');
const btnBoat = $('btnBoat');
const btnNight = $('btnNight');
const btnPan = $('btnPan');
const btnPass = $('btnPass');
const btnPaint = $('btnPaint');
const promptEl = $('prompt');
const toastEl = $('toast');
const teaCard = $('teaCard');
const teaText = $('teaText');
const poemEl = $('poem');
const poemText = $('poemText');
const panHint = $('panHint');
const timeLabel = $('timeLabel');
const visitsEl = $('visitsN');
const paintEl = $('paint');
const paintImg = $('paintImg');
const paintSave = $('paintSave');
const paintStrip = $('paintStrip');
const fadeEl = $('fade');
let toastTimer = 0;
let promptText = '';
let paintOpen = false;
const drafts = [];

/* ---------------- 入画人次（本机计数） ---------------- */
let visits = 1;
try {
  const key = 'qingming-riverside.visits';
  const n = parseInt(window.localStorage.getItem(key) || '0', 10) || 0;
  visits = n + 1;
  window.localStorage.setItem(key, String(visits));
} catch (_) {
  visits = 1;
}
if (visitsEl) visitsEl.textContent = visits.toLocaleString('zh-CN');

/* ---------------- 天气与天色 ---------------- */
let wet = 0, wetT = 0, dusk = 0, duskT = 0;
let clearGlow = 0;

function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('on'), 2400);
}

function refreshButtons() {
  btnRain.textContent = wetT > 0.5 ? '放 晴' : '时 雨';
  btnRain.classList.toggle('on', wetT > 0.5);
  btnNight.textContent = duskT > 0.5 ? '白 昼' : '夜 景';
  btnNight.classList.toggle('on', duskT > 0.5);
  btnBoat.textContent = mode === 'boat' ? '下 船' : '乘 船';
  btnBoat.classList.toggle('dim', mode !== 'boat' && !nearDock());
  btnPan.classList.toggle('on', mode === 'pan');
  btnPass.classList.toggle('on', mode === 'watch');
}

function nearDock() {
  if (mode !== 'walk') return false;
  const dx = player.x - 18;
  const dz = player.z + 7.6;
  return dx * dx + dz * dz < 22;
}
function nearTea() {
  if (mode !== 'walk') return false;
  const dx = player.x - seat.x;
  const dz = player.z - seat.z;
  return dx * dx + dz * dz < 6.5;
}

function setRain(on, silent) {
  const wasWet = wetT > 0.5;
  wetT = on ? 1 : 0;
  refreshButtons();
  if (!silent) {
    if (on) toast('时雨：雨丝入汴河');
    else if (wasWet) toast('雨霁：云开一层光');
    else toast('云开：仍是一河春水');
  }
  if (!on && wasWet) clearGlow = 1;
}
function setNight(on, silent) {
  duskT = on ? 1 : 0;
  refreshButtons();
  timeLabel.textContent = on ? '月 上 · 汴 河' : '辰 时 · 清 明';
  if (!silent) toast(on ? '月出汴河：灯火次第' : '天光重开：回到清明');
}
btnRain.addEventListener('click', () => setRain(wetT < 0.5));
btnNight.addEventListener('click', () => setNight(duskT < 0.5));

/* ---------------- 上下船 ---------------- */
let fadeBusy = false;
function fadeSwap(fn) {
  if (fadeBusy) return;
  fadeBusy = true;
  fadeEl.classList.add('on');
  setTimeout(() => {
    fn();
    requestAnimationFrame(() => {
      fadeEl.classList.remove('on');
      setTimeout(() => { fadeBusy = false; }, 420);
    });
  }, 380);
}

function board(force) {
  if (mode !== 'walk' || river.riding) return;
  if (!force && !nearDock()) {
    toast('先走到河南岸的码头栈桥');
    return;
  }
  fadeSwap(() => {
    river.board();
    mode = 'boat';
    player.yaw = river.heading - Math.PI / 2;
    player.pitch = 0.01;
    refreshButtons();
    updatePrompt();
  });
}
function disembark() {
  if (mode !== 'boat') return;
  fadeSwap(() => {
    const bp = river.boatPosition;
    const p = river.leave(bp.x, bp.z);
    player.x = p.x;
    player.z = p.z;
    player.y = world.heightAt(p.x, p.z);
    player.pitch = 0;
    mode = 'walk';
    refreshButtons();
    updatePrompt();
  });
}
btnBoat.addEventListener('click', () => {
  if (mode === 'boat') disembark();
  else board(false);
});

/* ---------------- 饮茶 ---------------- */
const TEA_LINES = [
  '一盏雨前茶，半江春水绿。',
  '坐看船过桥，茶烟低入水。',
  '汴水无声过柳津，且停一晌清明。',
];
function enterSit(force) {
  if (mode !== 'walk') return;
  if (!force && !nearTea()) return;
  mode = 'sit';
  player.x = seat.x;
  player.z = seat.z;
  player.y = 0;
  player.yaw = seat.yaw;
  player.pitch = -0.03;
  teaText.textContent = TEA_LINES[(teaLine++) % TEA_LINES.length];
  teaCard.classList.add('on');
  world.setSteam(true);
  refreshButtons();
  updatePrompt();
}
function leaveSit() {
  if (mode !== 'sit') return;
  mode = 'walk';
  teaCard.classList.remove('on');
  world.setSteam(false);
  player.x = seat.x;
  player.z = seat.z;
  refreshButtons();
  updatePrompt();
}

/* ---------------- 全景与过船 ---------------- */
function enterPan() {
  if (mode === 'pan') return;
  if (mode !== 'walk') {
    toast('先回到岸边再看全景');
    return;
  }
  mode = 'pan';
  panT = 0;
  panHint.classList.add('on');
  refreshButtons();
  updatePrompt();
}
function enterWatch() {
  if (mode === 'watch') return;
  if (mode === 'boat') {
    toast('舟中已见虹桥');
    return;
  }
  if (mode === 'sit') {
    toast('先起身，再过桥看船');
    return;
  }
  if (mode === 'pan') exitView();
  mode = 'watch';
  watchT = 0;
  river.stagePass(passTarget);
  refreshButtons();
  updatePrompt();
}
function exitView() {
  if (mode !== 'pan' && mode !== 'watch') return;
  mode = 'walk';
  panHint.classList.remove('on');
  refreshButtons();
  updatePrompt();
}
btnPan.addEventListener('click', () => {
  if (mode === 'pan') exitView();
  else enterPan();
});
btnPass.addEventListener('click', () => {
  if (mode === 'watch') exitView();
  else enterWatch();
});

/* ---------------- 留画 ---------------- */
function renderDrafts(active) {
  paintStrip.innerHTML = '';
  drafts.forEach((url) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.style.backgroundImage = `url(${url})`;
    b.classList.toggle('on', url === active);
    b.addEventListener('click', () => {
      paintImg.src = url;
      paintSave.href = url;
      [...paintStrip.children].forEach((el) => el.classList.remove('on'));
      b.classList.add('on');
    });
    paintStrip.appendChild(b);
  });
}
function openPaint(url) {
  paintOpen = true;
  paintImg.src = url;
  paintSave.href = url;
  paintEl.classList.add('on');
  renderDrafts(url);
}
function closePaint() {
  paintOpen = false;
  paintEl.classList.remove('on');
}
function makePainting() {
  if (paintOpen) return;
  try {
    // 同步再绘一帧，保证抓取到当前画面
    renderer.render(scene, camera);
    const cv = composePainting(renderer.domElement);
    const url = cv.toDataURL('image/png');
    drafts.unshift(url);
    if (drafts.length > 5) drafts.pop();
    openPaint(url);
    toast('墨色已定 · 可存下画稿');
  } catch (err) {
    toast('画稿未成，再试一次');
  }
}
btnPaint.addEventListener('click', makePainting);
$('paintClose').addEventListener('click', closePaint);
$('teaStand').addEventListener('click', leaveSit);
paintEl.addEventListener('click', (e) => {
  if (e.target === paintEl) closePaint();
});

/* ---------------- 提示 ---------------- */
function updatePrompt() {
  let msg = '';
  if (mode === 'boat') msg = '汴 河 泛 舟 · 按 E 上 岸';
  else if (mode === 'sit') msg = '茶 烟 静 观 · 按 E 起 身';
  else if (mode === 'watch') msg = '桥 下 过 船 · 点 按 或 E 退 出';
  else if (mode === 'pan') msg = '';
  else if (nearDock()) msg = '码 头 栈 桥 · 按 E 登 船';
  else if (nearTea()) msg = '茶 肆 · 按 E 入 座 饮 茶';
  if (msg === promptText) return;
  promptText = msg;
  promptEl.textContent = msg;
  promptEl.classList.toggle('on', !!msg);
}

/* ---------------- 静观题诗 ---------------- */
let idleT = 0;
let poemT = 0;
let poemCool = 0;
let poemOn = false;
function poemAt() {
  if (Math.abs(player.x) < 4 && Math.abs(player.z) < 4.5) return '一桥横汴水，两岸市声长。';
  if (Math.hypot(player.x - 18, player.z + 6) < 5) return '橹声摇碎河心月，柳影低笼画里人。';
  if (Math.hypot(player.x - seat.x, player.z - seat.z) < 3.5) return '茶烟起处停舟看，一晌清明半日闲。';
  return '';
}
function tickPoem(dt) {
  if (poemOn) {
    poemT -= dt;
    if (poemT <= 0) {
      poemOn = false;
      poemEl.classList.remove('on');
      poemCool = 14;
    }
    return;
  }
  poemCool = Math.max(0, poemCool - dt);
  const idle = mode === 'walk' && keys.size === 0 && dragId === null;
  if (!idle || poemCool > 0) {
    idleT = 0;
    return;
  }
  idleT += dt;
  if (idleT > 7) {
    const line = poemAt();
    idleT = 0;
    if (line) {
      poemText.textContent = line;
      poemEl.classList.add('on');
      poemOn = true;
      poemT = 9;
    }
  }
}

/* ---------------- 输入 ---------------- */
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (paintOpen) {
      closePaint();
      return;
    }
    if (mode === 'pan' || mode === 'watch') {
      exitView();
      return;
    }
    if (mode === 'sit') {
      leaveSit();
      return;
    }
    post('exit');
    return;
  }
  if (paintOpen) return;
  if (mode === 'pan' || mode === 'watch') {
    exitView();
    return;
  }
  if (mode === 'sit' && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    leaveSit();
    return;
  }
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === 'KeyE') {
    if (mode === 'boat') disembark();
    else if (mode === 'sit') leaveSit();
    else if (nearDock()) board(false);
    else if (nearTea()) enterSit(false);
  }
  if (e.code === 'KeyR') setRain(wetT < 0.5);
  if (e.code === 'KeyN') setNight(duskT < 0.5);
  if (e.code === 'KeyP') makePainting();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

// 拖拽环视
const canvas = renderer.domElement;
canvas.addEventListener('pointerdown', (e) => {
  if (mode === 'pan' || mode === 'watch') {
    exitView();
    return;
  }
  if (dragId !== null) return;
  dragId = e.pointerId;
  lastPX = e.clientX;
  lastPY = e.clientY;
  try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId !== dragId) return;
  const dx = e.clientX - lastPX;
  const dy = e.clientY - lastPY;
  lastPX = e.clientX;
  lastPY = e.clientY;
  const sens = e.pointerType === 'touch' ? 0.0042 : 0.0031;
  player.yaw -= dx * sens;
  player.pitch = clamp(player.pitch - dy * sens, -1.15, 1.05);
});
function endDrag(e) {
  if (e.pointerId !== dragId) return;
  dragId = null;
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

// 摇杆
const stickEl = $('stick');
const knob = $('knob');
let stickId = null;
const R = 44;
function stickSet(e) {
  const r = stickEl.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  let dx = e.clientX - cx;
  let dy = e.clientY - cy;
  const len = Math.hypot(dx, dy) || 1;
  const k = Math.min(1, len / R);
  dx = (dx / len) * k;
  dy = (dy / len) * k;
  stickX = dx;
  stickY = -dy;
  knob.style.transform = `translate(${dx * R}px, ${dy * R}px)`;
}
stickEl.addEventListener('pointerdown', (e) => {
  stickId = e.pointerId;
  try { stickEl.setPointerCapture(e.pointerId); } catch (_) {}
  stickSet(e);
});
stickEl.addEventListener('pointermove', (e) => {
  if (e.pointerId === stickId) stickSet(e);
});
function stickEnd(e) {
  if (e.pointerId !== stickId) return;
  stickId = null;
  stickX = 0;
  stickY = 0;
  knob.style.transform = 'translate(0,0)';
}
stickEl.addEventListener('pointerup', stickEnd);
stickEl.addEventListener('pointercancel', stickEnd);

/* ---------------- 行走 ---------------- */
function updateWalk(dt) {
  let f = 0, s = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) s += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) s -= 1;
  f += stickY;
  s += stickX;
  const mag = Math.hypot(f, s);
  const run = keys.has('ShiftLeft') || keys.has('ShiftRight');
  const speed = run ? 6.0 : 3.5;

  if (mag > 0.05) {
    const k = Math.min(1, mag) / mag;
    const sy = Math.sin(player.yaw);
    const cy = Math.cos(player.yaw);
    moveBy((-sy * f + cy * s) * k * speed * dt, (-cy * f - sy * s) * k * speed * dt);
    bobT += dt * (run ? 11.5 : 8.0);
    bobAmp = damp(bobAmp, 1, 8, dt);
  } else {
    bobAmp = damp(bobAmp, 0, 9, dt);
  }

  player.y = damp(player.y, world.heightAt(player.x, player.z), 13, dt);
  const bob = Math.sin(bobT * 2) * 0.032 * bobAmp;
  camera.position.set(player.x, player.y + 1.68 + bob, player.z);
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;
  camera.rotation.z = 0;
}

/* ---------------- 主循环 ---------------- */
let t = 0;
let first = true;
const clock = new THREE.Clock();

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  t += dt;

  wet = damp(wet, wetT, 1.9, dt);
  dusk = damp(dusk, duskT, 1.5, dt);
  if (Math.abs(wet - wetT) < 0.002) wet = wetT;
  if (Math.abs(dusk - duskT) < 0.002) dusk = duskT;
  clearGlow = Math.max(0, clearGlow - dt * 0.09);

  world.setAtmosphere(wet, dusk);
  river.setAtmosphere(wet, dusk, world.lightDir, scene.fog.color, scene.fog.near, scene.fog.far);
  renderer.toneMappingExposure = 0.95 + clearGlow * 0.06;

  river.update(t, dt);
  people.update(t, dt);
  rain.update(t, camera.position, wet);
  world.update(t, dt, camera);

  // 桥上探头看船
  const passing = Math.abs(river.cargoX) < 8 || Math.abs(river.rideX) < 8;
  people.setWatch(passing);

  if (mode === 'boat') {
    camera.position.copy(river.eye);
    camera.rotation.y = player.yaw;
    camera.rotation.x = player.pitch;
    camera.rotation.z = 0;
    camera.position.y += Math.sin(t * 1.1) * 0.012;
  } else if (mode === 'sit') {
    camera.position.set(seat.x, 1.18, seat.z);
    camera.rotation.y = player.yaw;
    camera.rotation.x = player.pitch;
    camera.rotation.z = 0;
  } else if (mode === 'pan') {
    panT += dt;
    const u = 0.5 - 0.5 * Math.cos(panT * 0.115);
    camera.position.set(58 - 94 * u, 17 - 5.5 * u, -16 + 8 * u);
    camera.lookAt(0, 3.4, 0);
  } else if (mode === 'watch') {
    watchT += dt;
    const u = Math.min(1, watchT / 16);
    camera.position.set(-16.5 + 4.8 * u, 2.32 - 0.14 * u, -12.35 + 0.6 * u);
    camera.lookAt(0, 3.0, 0);
    if (watchT > 16) exitView();
  } else {
    updateWalk(dt);
  }

  world.setFocus(camera.position.x, camera.position.z);
  tickPoem(dt);

  const near = nearDock();
  if (near !== nearCache || mode !== prevMode) {
    nearCache = near;
    prevMode = mode;
    refreshButtons();
  }
  updatePrompt();

  renderer.render(scene, camera);

  if (first) {
    first = false;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      loadingEl.classList.add('done');
      post('ready');
    }));
  }
}
let prevMode = mode;

/* ---------------- 尺寸 ---------------- */
function resize() {
  const w = innerWidth, h = innerHeight;
  camera.aspect = w / h;
  camera.fov = camera.aspect < 0.85 ? 78 : camera.aspect < 1.2 ? 70 : 66;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
window.addEventListener('resize', resize);
resize();

/* ---------------- 调试/验收参数 ---------------- */
const q = new URLSearchParams(location.search);
if (q.has('x')) player.x = parseFloat(q.get('x'));
if (q.has('z')) player.z = parseFloat(q.get('z'));
if (q.has('yaw')) player.yaw = parseFloat(q.get('yaw'));
if (q.has('pitch')) player.pitch = parseFloat(q.get('pitch'));
if (q.has('rain')) { setRain(true, true); wet = wetT = 1; }
if (q.has('dusk') || q.has('night')) { setNight(true, true); dusk = duskT = 1; }
if (q.has('hud') && q.get('hud') === '0') $('hud').style.display = 'none';
if (q.has('touch')) document.body.classList.add('touch');
if (q.has('cargo')) passTarget = parseFloat(q.get('cargo'));
if (q.has('click')) {
  const delay = q.has('clickat') ? parseFloat(q.get('clickat')) : 1400;
  setTimeout(() => {
    const el = document.getElementById(q.get('click'));
    if (el) el.click();
  }, delay);
}
if (q.has('stats')) {
  setInterval(() => {
    const el = document.getElementById('diag');
    el.textContent = 'calls ' + renderer.info.render.calls + ' tris ' + renderer.info.render.triangles
      + ' geo ' + renderer.info.memory.geometries + ' tex ' + renderer.info.memory.textures
      + ' mode ' + mode + ' cargo ' + river.cargoX.toFixed(1);
  }, 1000);
}
function waitReady(fn) {
  if (first) requestAnimationFrame(() => waitReady(fn));
  else setTimeout(fn, 300);
}
if (q.has('ride')) {
  waitReady(() => {
    river.board();
    mode = 'boat';
    player.yaw = river.heading - Math.PI / 2;
    player.pitch = 0.01;
    refreshButtons();
  });
}
if (q.has('pan')) {
  waitReady(() => enterPan());
}
if (q.has('pass')) {
  waitReady(() => enterWatch());
}
if (q.has('tea')) {
  waitReady(() => {
    player.x = seat.x;
    player.z = seat.z + 0.8;
    enterSit(true);
  });
}
if (q.has('paint')) {
  waitReady(() => setTimeout(() => makePainting(), 900));
}

/* ---------------- 宿主桥 ---------------- */
window.SkyRoam = {
  ready: () => post('ready'),
  exit: () => post('exit'),
  paint: makePainting,
  scene,
  camera,
  world,
  river,
};

refreshButtons();
updatePrompt();
camera.position.set(player.x, player.y + 1.68, player.z);
camera.rotation.y = player.yaw;
camera.rotation.x = player.pitch;
frame();
