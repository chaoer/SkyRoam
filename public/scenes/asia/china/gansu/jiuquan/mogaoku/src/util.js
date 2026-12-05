// 共用工具：随机数、画布、贴图、做旧
import * as THREE from 'three';
export const C = {
  red: '#8e4a35', red2: '#a65a40', red3: '#b96b4d', redDark: '#6a3325',
  green: '#6f8a68', green2: '#87a079', green3: '#9bb38a', greenDark: '#4d6750',
  blue: '#4d6f79', blue2: '#5f8792', blue3: '#76a0a8', blueDark: '#38545e',
  chalk: '#e4d8bb', chalk2: '#d3c3a2', chalk3: '#bfae8d', chalkDark: '#a08a6b',
  ink: '#2f2520', ink2: '#48372b', ink3: '#5b4736',
  plaster: '#b8a17c', plaster2: '#a08764', plasterDark: '#7d674c',
  gold: '#c69a55', gold2: '#dbb878', skin: '#c6a179', skin2: '#d2b28c',
  vermilion: '#b03a2b', white: '#f0e7d2'
};

export function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
export const rand = (r, a, b) => a + (b - a) * r();
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t);
};
export const smootherstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1); return t * t * t * (t * (t * 6 - 15) + 10);
};
export const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const TAU = Math.PI * 2;

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export function makeTex(cv, opt = {}) {
  const { repeatX = 1, repeatY = 1, srgb = true, aniso = 4, flipY = true } = opt;
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = (repeatX !== 1 || repeatY !== 1) ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = aniso;
  t.flipY = flipY;
  return t;
}

export function pathFrom(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

export function fillPoly(ctx, pts, color) {
  pathFrom(ctx, pts);
  ctx.fillStyle = color;
  ctx.fill();
}

// 不规则圆斑（剥落、污渍）
export function blobPath(ctx, cx, cy, rx, ry, r, wobble = 0.28) {
  const n = 18;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU;
    const k = 1 + (r() - 0.5) * wobble * 2;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  ctx.beginPath();
  ctx.moveTo((pts[0][0] + pts[n - 1][0]) / 2, (pts[0][1] + pts[n - 1][1]) / 2);
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  ctx.closePath();
}

// 裂纹：随机游走 + 分叉
export function crack(ctx, x, y, len, angle, r, depth = 0) {
  ctx.save();
  ctx.strokeStyle = `rgba(44,32,23,${rand(r, .18, .38)})`;
  ctx.lineWidth = rand(r, .5, 1.25);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  let px = x, py = y, a = angle;
  const n = Math.max(4, len / 9);
  for (let i = 0; i < n; i++) {
    a += rand(r, -.5, .5);
    px += Math.cos(a) * 9;
    py += Math.sin(a) * 9;
    ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
  if (depth < 2 && r() < .45) {
    const bi = Math.floor(rand(r, 2, n - 1));
    const bx = x + Math.cos(angle) * bi * 9;
    const by = y + Math.sin(angle) * bi * 9;
    crack(ctx, bx, by, len * .5, angle + rand(r, -1.2, 1.2), r, depth + 1);
  }
}

// 统一做旧：褪色、污渍、地仗剥落、细裂纹、颗粒
export function age(ctx, w, h, seed = 7, amount = 1) {
  const r = mulberry32(seed);
  // 整体褪色 / 泛黄
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = 'rgba(188,166,132,0.18)';
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = 'rgba(216,196,158,0.10)';
  ctx.fillRect(0, 0, w, h);

  // 大块污渍
  for (let i = 0; i < 26 * amount; i++) {
    const x = r() * w, y = r() * h;
    const rad = rand(r, w * .02, w * .09);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    const dark = r() < .6;
    g.addColorStop(0, dark ? 'rgba(70,50,34,0.13)' : 'rgba(120,90,55,0.10)');
    g.addColorStop(1, 'rgba(70,50,34,0)');
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';

  // 地仗剥落：成片露出土壁
  const peels = Math.round(16 * amount);
  for (let i = 0; i < peels; i++) {
    const x = rand(r, 0, w), y = rand(r, 0, h);
    const rx = rand(r, w * .008, w * .035), ry = rand(r, h * .008, h * .05);
    ctx.save();
    blobPath(ctx, x, y, rx, ry, r, .45);
    ctx.fillStyle = r() < .5 ? 'rgba(150,126,96,0.55)' : 'rgba(122,100,73,0.45)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(92,72,50,0.28)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // 剥落边缘的浅色粉化边
    ctx.strokeStyle = 'rgba(226,210,178,0.05)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  // 细裂纹
  for (let i = 0; i < Math.round(26 * amount); i++) {
    crack(ctx, r() * w, r() * h, rand(r, 40, 180), r() * TAU, r);
  }

  // 颗粒噪点
  const n = Math.floor(w * h / 900);
  for (let i = 0; i < n; i++) {
    const a = rand(r, .015, .07);
    ctx.fillStyle = r() < .5 ? `rgba(40,30,22,${a})` : `rgba(235,222,190,${a})`;
    const s = r() < .9 ? 1 : 2;
    ctx.fillRect(r() * w, r() * h, s, s);
  }
  ctx.restore();
}

// 纸/壁底色
export function plasterBase(ctx, w, h, seed = 3, tint = '#c0a983') {
  const r = mulberry32(seed);
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 300; i++) {
    const x = r() * w, y = r() * h, rad = rand(r, 4, w * .05);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, r() < .5 ? 'rgba(255,244,216,0.05)' : 'rgba(96,74,50,0.05)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill();
  }
}

export function outline(ctx, color = 'rgba(47,37,32,0.75)', width = 1.4) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
}
