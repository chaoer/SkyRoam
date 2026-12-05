// 程序化贴图：全部由 Canvas 2D 现场绘制，无外部图片
import * as THREE from 'three';
import { rnd, rr, canvas2d } from './util.js';

export function tex(cv, opt = {}) {
  const t = new THREE.CanvasTexture(cv);
  const wrap = opt.wrap === false ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.wrapS = t.wrapT = wrap;
  if (opt.repeat) t.repeat.set(opt.repeat[0], opt.repeat[1]);
  t.colorSpace = opt.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = opt.aniso === undefined ? 8 : opt.aniso;
  return t;
}

function speckle(g, S, n, amt) {
  for (let i = 0; i < n; i++) {
    const dark = rnd() < 0.5;
    g.fillStyle = dark
      ? `rgba(20,18,14,${rr(0.015, amt)})`
      : `rgba(255,252,244,${rr(0.012, amt * 0.8)})`;
    g.fillRect(rr(0, S), rr(0, S), rr(1, 3), rr(1, 3));
  }
}

/* ---------------- 天空（晨雾中的清明） ---------------- */
export function skyTexture() {
  const W = 1024, H = 512, c = canvas2d(W, H), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0.0, '#5d7f9b');
  gr.addColorStop(0.22, '#7f9db0');
  gr.addColorStop(0.4, '#b8c9cb');
  gr.addColorStop(0.47, '#dcd9c8');
  gr.addColorStop(0.51, '#e4dcc8');
  gr.addColorStop(0.58, '#d8d0ba');
  gr.addColorStop(0.72, '#c4bda9');
  gr.addColorStop(1.0, '#ada797');
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);

  // 晨光
  const sun = g.createRadialGradient(W * 0.64, H * 0.45, 8, W * 0.64, H * 0.45, 250);
  sun.addColorStop(0, 'rgba(255,240,198,0.55)');
  sun.addColorStop(0.3, 'rgba(255,226,175,0.22)');
  sun.addColorStop(1, 'rgba(255,220,168,0)');
  g.fillStyle = sun;
  g.fillRect(0, 0, W, H);

  // 薄云（左右各补一份，贴合球面接缝）
  for (let i = 0; i < 54; i++) {
    const x = rr(-80, W + 80);
    const y = rr(H * 0.05, H * 0.42);
    const w = rr(70, 260);
    const h = w * rr(0.08, 0.18);
    const a = rr(0.03, 0.1);
    for (const dx of [-W, 0, W]) {
      const cg = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      cg.addColorStop(0, `rgba(255,252,244,${a})`);
      cg.addColorStop(1, 'rgba(255,252,244,0)');
      g.save();
      g.translate(x + dx, y);
      g.scale(w, h);
      g.fillStyle = cg;
      g.beginPath();
      g.arc(0, 0, 1, 0, 7);
      g.fill();
      g.restore();
    }
  }

  // 近地水汽
  const hz = g.createLinearGradient(0, H * 0.4, 0, H * 0.56);
  hz.addColorStop(0, 'rgba(234,228,210,0)');
  hz.addColorStop(0.72, 'rgba(234,228,210,0.46)');
  hz.addColorStop(1, 'rgba(222,214,194,0.86)');
  g.fillStyle = hz;
  g.fillRect(0, H * 0.4, W, H * 0.16);

  return c;
}

/* ---------------- 远山与远树（背景环带） ---------------- */
export function hillTexture() {
  const W = 2048, H = 512, c = canvas2d(W, H), g = c.getContext('2d');
  g.clearRect(0, 0, W, H);

  const layers = [
    { base: 0.58, amp: 0.085, col: 'rgba(154,167,161,0.42)', f: 2.0, off: 0.0 },
    { base: 0.70, amp: 0.105, col: 'rgba(126,141,133,0.5)', f: 3.1, off: 2.4 },
    { base: 0.82, amp: 0.115, col: 'rgba(98,113,104,0.62)', f: 4.6, off: 4.9 },
  ];

  for (let li = 0; li < layers.length; li++) {
    const L = layers[li];
    g.beginPath();
    g.moveTo(0, H);
    const pts = [];
    for (let x = 0; x <= W; x += 6) {
      const u = (x / W) * Math.PI * 2;
      const h =
        L.amp * (0.55 + 0.3 * Math.sin(u * L.f + L.off) + 0.15 * Math.sin(u * (L.f * 2.3) + L.off * 1.7));
      const y = H * (L.base - h);
      pts.push([x, y]);
      g.lineTo(x, y);
    }
    g.lineTo(W, H);
    g.closePath();
    g.fillStyle = L.col;
    g.fill();

    // 山脊树梢 / 村落
    if (li === 2) {
      for (let k = 0; k < 260; k++) {
        const [x, y] = pts[Math.floor(rr(0, pts.length - 1))];
        if (y > H * 0.9) continue;
        const s = rr(2, 7);
        g.fillStyle = `rgba(78,92,84,${rr(0.25, 0.55)})`;
        g.beginPath();
        g.moveTo(x - s, y + 1);
        g.lineTo(x, y - s * 1.6);
        g.lineTo(x + s, y + 1);
        g.closePath();
        g.fill();
      }
      // 村舍
      for (let k = 0; k < 26; k++) {
        const [x, y] = pts[Math.floor(rr(0.15, pts.length * 0.9))];
        const w = rr(14, 34), hh = rr(6, 12);
        g.fillStyle = 'rgba(70,82,76,0.55)';
        g.beginPath();
        g.moveTo(x - w / 2, y + 2);
        g.lineTo(x - w / 2, y - hh);
        g.lineTo(x, y - hh - hh * 0.7);
        g.lineTo(x + w / 2, y - hh);
        g.lineTo(x + w / 2, y + 2);
        g.closePath();
        g.fill();
      }
      // 一座塔
      {
        const x = W * 0.735, y = H * 0.56;
        g.fillStyle = 'rgba(80,95,88,0.7)';
        for (let t = 0; t < 5; t++) {
          const w = 26 - t * 4.4, yy = y - t * 17;
          g.fillRect(x - w / 2, yy - 12, w, 10);
          g.beginPath();
          g.moveTo(x - w / 2 - 6, yy - 12);
          g.lineTo(x, yy - 20);
          g.lineTo(x + w / 2 + 6, yy - 12);
          g.closePath();
          g.fill();
        }
        g.fillRect(x - 2, y - 110, 4, 22);
      }
    }
  }

  // 底部融入雾色
  const grd = g.createLinearGradient(0, H * 0.8, 0, H);
  grd.addColorStop(0, 'rgba(196,200,190,0)');
  grd.addColorStop(1, 'rgba(196,200,190,0.85)');
  g.fillStyle = grd;
  g.fillRect(0, H * 0.8, W, H * 0.2);

  return c;
}

/* ---------------- 瓦 ---------------- */
export function roofTexture() {
  const S = 512, c = canvas2d(S, S), g = c.getContext('2d');
  g.fillStyle = '#3b4244';
  g.fillRect(0, 0, S, S);
  const cols = 12, cw = S / cols;
  for (let i = 0; i < cols; i++) {
    const x = i * cw;
    const grd = g.createLinearGradient(x, 0, x + cw, 0);
    grd.addColorStop(0, 'rgba(0,0,0,0.34)');
    grd.addColorStop(0.32, 'rgba(236,240,236,0.10)');
    grd.addColorStop(0.6, 'rgba(210,216,210,0.05)');
    grd.addColorStop(1, 'rgba(0,0,0,0.4)');
    g.fillStyle = grd;
    g.fillRect(x, 0, cw, S);
    for (let y = 0; y < S; y += 26) {
      const oy = (i % 2) * 7;
      g.fillStyle = 'rgba(0,0,0,0.24)';
      g.fillRect(x, y + oy, cw, 3);
      g.fillStyle = 'rgba(255,255,255,0.06)';
      g.fillRect(x, y + oy + 3, cw, 1);
    }
  }
  for (let i = 0; i < 320; i++) {
    g.fillStyle = `rgba(${rnd() < 0.45 ? '188,197,178' : '14,16,16'},${rr(0.02, 0.08)})`;
    g.fillRect(rr(0, S), rr(0, S), rr(2, 10), rr(2, 8));
  }
  return c;
}

/* ---------------- 木 ---------------- */
export function woodTexture() {
  const S = 512, c = canvas2d(S, S), g = c.getContext('2d');
  g.fillStyle = '#5c4630';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 110; i++) {
    const x = rr(0, S), w = rr(1, 7);
    g.fillStyle = `rgba(${rnd() < 0.55 ? '32,23,15' : '128,101,70'},${rr(0.04, 0.14)})`;
    g.fillRect(x, 0, w, S);
  }
  for (let i = 0; i < 30; i++) {
    const x0 = rr(0, S);
    g.strokeStyle = `rgba(${rnd() < 0.5 ? '28,20,13' : '136,110,80'},${rr(0.06, 0.19)})`;
    g.lineWidth = rr(0.6, 2.2);
    g.beginPath();
    g.moveTo(x0, -6);
    for (let y = 0; y <= S + 6; y += 34) {
      g.lineTo(x0 + Math.sin(y * 0.021 + i * 1.7) * rr(1.2, 4.5), y);
    }
    g.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const x = rr(30, S - 30), y = rr(30, S - 30);
    g.strokeStyle = 'rgba(30,22,15,0.5)';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(x, y, rr(4, 10), rr(9, 20), rr(-0.4, 0.4), 0, 7);
    g.stroke();
  }
  speckle(g, S, 400, 0.06);
  return c;
}

/* ---------------- 白灰墙 ---------------- */
export function plasterTexture() {
  const S = 512, c = canvas2d(S, S), g = c.getContext('2d');
  g.fillStyle = '#e9e3d4';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 60; i++) {
    const x = rr(0, S), y = rr(0, S), r = rr(30, 160);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    const v = rnd() < 0.5 ? '255,252,242' : '206,199,182';
    gr.addColorStop(0, `rgba(${v},${rr(0.05, 0.16)})`);
    gr.addColorStop(1, `rgba(${v},0)`);
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  }
  for (let i = 0; i < 18; i++) {
    const x = rr(0, S);
    const gr = g.createLinearGradient(x, 0, x + 12, 0);
    gr.addColorStop(0, 'rgba(172,164,146,0)');
    gr.addColorStop(0.5, `rgba(172,164,146,${rr(0.05, 0.12)})`);
    gr.addColorStop(1, 'rgba(172,164,146,0)');
    g.fillStyle = gr;
    g.fillRect(x, 0, 12, S);
  }
  speckle(g, S, 900, 0.05);
  return c;
}

/* ---------------- 街道石板 ---------------- */
export function paveTexture() {
  const S = 512, c = canvas2d(S, S), g = c.getContext('2d');
  g.fillStyle = '#443f36';
  g.fillRect(0, 0, S, S);
  const rows = 8, rh = S / rows;
  for (let r = 0; r < rows; r++) {
    let x = -rr(10, 140);
    while (x < S) {
      const w = rr(70, 150);
      const col = new THREE.Color('#6a6252').offsetHSL(rr(-0.014, 0.012), rr(-0.02, 0.02), rr(-0.06, 0.045));
      g.fillStyle = '#' + col.getHexString();
      g.fillRect(x + 3, r * rh + 3, w - 6, rh - 6);
      g.fillStyle = 'rgba(255,250,238,0.045)';
      g.fillRect(x + 3, r * rh + 3, w - 6, 2);
      g.fillStyle = 'rgba(26,24,20,0.09)';
      g.fillRect(x + 3, r * rh + rh - 6, w - 6, 3);
      for (let m = 0; m < 40; m++) {
        g.fillStyle = rnd() < 0.5
          ? `rgba(246,240,226,${rr(0.02, 0.06)})`
          : `rgba(42,38,32,${rr(0.02, 0.07)})`;
        g.fillRect(x + rr(6, w - 6), r * rh + rr(6, rh - 6), rr(1, 4), rr(1, 3));
      }
      x += w;
    }
  }
  // 水渍、苔痕
  for (let i = 0; i < 26; i++) {
    const x = rr(0, S), y = rr(0, S), rad = rr(14, 70);
    const gr = g.createRadialGradient(x, y, 2, x, y, rad);
    const v = rnd() < 0.6 ? '44,42,36' : '78,86,62';
    gr.addColorStop(0, `rgba(${v},${rr(0.05, 0.16)})`);
    gr.addColorStop(1, `rgba(${v},0)`);
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, rad, 0, 7);
    g.fill();
  }
  return c;
}

/* ---------------- 河街夯土与碎石 ---------------- */
export function streetTexture() {
  const S = 1024, c = canvas2d(S, S), g = c.getContext('2d');
  g.fillStyle = '#6a6251';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 180; i++) {
    const x = rr(0, S), y = rr(0, S), rad = rr(40, 230);
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const col = rnd() < 0.5 ? '120,111,90' : '68,62,50';
    gr.addColorStop(0, `rgba(${col},${rr(0.05, 0.18)})`);
    gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, rad, 0, 7);
    g.fill();
  }
  // 碎石
  for (let i = 0; i < 3000; i++) {
    const x = rr(0, S), y = rr(0, S);
    g.fillStyle = `rgba(${rnd() < 0.45 ? '162,154,134' : '50,46,38'},${rr(0.10, 0.4)})`;
    g.beginPath();
    g.ellipse(x, y, rr(1, 4), rr(1, 3), rr(0, 3), 0, 7);
    g.fill();
  }
  // 零星石板
  for (let i = 0; i < 30; i++) {
    const x = rr(0, S), y = rr(0, S), w = rr(34, 76), h = rr(22, 44);
    g.fillStyle = `rgba(${rnd() < 0.5 ? '128,120,104' : '104,98,84'},${rr(0.25, 0.5)})`;
    g.beginPath();
    g.moveTo(x + rr(-3, 3), y);
    g.lineTo(x + w, y + rr(-3, 3));
    g.lineTo(x + w - rr(0, 5), y + h);
    g.lineTo(x + rr(0, 5), y + h - rr(0, 4));
    g.closePath();
    g.fill();
  }
  // 车辙与扫痕
  for (let i = 0; i < 46; i++) {
    const y = rr(0, S);
    g.strokeStyle = `rgba(${rnd() < 0.5 ? '40,36,30' : '138,130,110'},${rr(0.04, 0.14)})`;
    g.lineWidth = rr(2, 9);
    g.beginPath();
    g.moveTo(-20, y);
    g.bezierCurveTo(S * 0.3, y + rr(-30, 30), S * 0.66, y + rr(-30, 30), S + 20, y + rr(-24, 24));
    g.stroke();
  }
  return c;
}

/* ---------------- 树影 / 接地阴影 ---------------- */
export function shadowTexture() {
  const S = 256, c = canvas2d(S, S), g = c.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(14,13,10,0.62)');
  gr.addColorStop(0.5, 'rgba(14,13,10,0.3)');
  gr.addColorStop(1, 'rgba(14,13,10,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  return c;
}

/* ---------------- 河岸条石 ---------------- */
export function quayTexture() {
  const S = 512, c = canvas2d(S, S), g = c.getContext('2d');
  g.fillStyle = '#4f4a40';
  g.fillRect(0, 0, S, S);
  let y = 0;
  let row = 0;
  while (y < S) {
    const h = 52 + (row % 3) * 10;
    let x = -rr(0, 80);
    while (x < S) {
      const w = rr(72, 140);
      const base = new THREE.Color('#7b7568').offsetHSL(rr(-0.01, 0.01), rr(-0.02, 0.02), rr(-0.05, 0.05));
      g.fillStyle = '#' + base.getHexString();
      g.fillRect(x + 3, y + 3, w - 6, h - 6);
      g.fillStyle = 'rgba(255,250,236,0.05)';
      g.fillRect(x + 3, y + 3, w - 6, 3);
      g.fillStyle = 'rgba(30,28,24,0.18)';
      g.fillRect(x + 3, y + h - 6, w - 6, 3);
      for (let m = 0; m < 70; m++) {
        g.fillStyle = `rgba(${rnd() < 0.5 ? '32,30,26' : '210,204,190'},${rr(0.02, 0.09)})`;
        g.fillRect(x + rr(6, w - 8), y + rr(6, h - 8), rr(1, 4), rr(1, 3));
      }
      x += w;
    }
    y += h;
    row++;
  }
  return c;
}

/* ---------------- 泥土草地 ---------------- */
export function earthTexture() {
  const S = 512, c = canvas2d(S, S), g = c.getContext('2d');
  g.fillStyle = '#77755f';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 240; i++) {
    const x = rr(0, S), y = rr(0, S), r = rr(8, 60);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    const v = rnd() < 0.5 ? '120,124,92' : '96,88,68';
    gr.addColorStop(0, `rgba(${v},${rr(0.08, 0.24)})`);
    gr.addColorStop(1, `rgba(${v},0)`);
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  }
  for (let i = 0; i < 1600; i++) {
    g.fillStyle = rnd() < 0.5
      ? `rgba(58,56,42,${rr(0.03, 0.10)})`
      : `rgba(146,142,104,${rr(0.03, 0.10)})`;
    g.fillRect(rr(0, S), rr(0, S), rr(1, 3), rr(1, 3));
  }
  return c;
}

/* ---------------- 布（条纹，配顶点色） ---------------- */
export function clothTexture() {
  const S = 256, c = canvas2d(S, S), g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += 20) {
    g.fillStyle = 'rgba(20,18,14,0.10)';
    g.fillRect(x, 0, 9, S);
    g.fillStyle = 'rgba(255,255,255,0.16)';
    g.fillRect(x + 12, 0, 2, S);
  }
  // 织纹
  for (let y = 0; y < S; y += 3) {
    g.fillStyle = 'rgba(0,0,0,0.03)';
    g.fillRect(0, y, S, 1);
  }
  return c;
}

/* ---------------- 苇席 / 船篷 ---------------- */
export function matTexture() {
  const S = 256, c = canvas2d(S, S), g = c.getContext('2d');
  g.fillStyle = '#b09a72';
  g.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 8) {
    g.fillStyle = y % 16 ? 'rgba(86,68,44,0.16)' : 'rgba(255,244,214,0.12)';
    g.fillRect(0, y, S, 2);
  }
  for (let x = 0; x < S; x += 12) {
    g.fillStyle = 'rgba(80,62,40,0.10)';
    g.fillRect(x, 0, 2, S);
  }
  for (let i = 0; i < 500; i++) {
    g.fillStyle = `rgba(${rnd() < 0.5 ? '70,56,36' : '220,204,168'},${rr(0.03, 0.10)})`;
    g.fillRect(rr(0, S), rr(0, S), rr(1, 6), rr(1, 2));
  }
  return c;
}

/* ---------------- 幌子图集：4×4 布招 ---------------- */
const BANNER_CELLS = ['酒', '茶', '布', '药', '米', '面', '香', '画', '客', '桥', '虹', '店', '行', '医', '鱼', '花'];

export function bannerAtlas() {
  const S = 1024, cell = S / 4, c = canvas2d(S, S), g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  const palettes = [
    { bg: '#e7dcc2', ink: '#2a241c' },
    { bg: '#3c4a5c', ink: '#eadfc6' },
    { bg: '#a94c38', ink: '#f0e6cf' },
    { bg: '#c8a45c', ink: '#2c2416' },
    { bg: '#5d6b52', ink: '#eee6d0' },
  ];
  for (let i = 0; i < 16; i++) {
    const col = i % 4, row = Math.floor(i / 4);
    const x = col * cell, y = row * cell;
    const p = palettes[(i * 3 + row) % palettes.length];
    g.save();
    // 布幅：上窄下摆略宽，底边毛边
    g.beginPath();
    g.moveTo(x + 20, y + 8);
    g.lineTo(x + cell - 18, y + 8);
    g.lineTo(x + cell - 10, y + cell - 26);
    for (let k = 0; k < 5; k++) {
      const t = 1 - k / 4;
      g.lineTo(x + 12 + t * (cell - 24), y + cell - 10 - (k % 2) * 7);
    }
    g.closePath();
    g.fillStyle = p.bg;
    g.fill();
    g.clip();
    // 布纹
    for (let s = 0; s < cell; s += 7) {
      g.fillStyle = 'rgba(0,0,0,0.035)';
      g.fillRect(x + s, y, 1, cell);
    }
    // 字
    g.fillStyle = p.ink;
    g.font = '700 168px "Noto Serif CJK SC", "Songti SC", "STSong", serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(BANNER_CELLS[i], x + cell / 2, y + cell * 0.52);
    // 边框
    g.strokeStyle = 'rgba(0,0,0,0.24)';
    g.lineWidth = 3;
    g.strokeRect(x + 22, y + 10, cell - 44, cell - 34);
    g.restore();
  }
  return c;
}

export function bannerUV(cellIndex) {
  const col = cellIndex % 4, row = Math.floor(cellIndex / 4);
  const u0 = col * 0.25, v1 = 1 - row * 0.25;
  return [u0, v1 - 0.25, u0 + 0.25, v1];
}

/* ---------------- 柳枝（透明幕帘） ---------------- */
function bezier(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  return [
    mt * mt * mt * p0[0] + 3 * mt * mt * t * p1[0] + 3 * mt * t * t * p2[0] + t * t * t * p3[0],
    mt * mt * mt * p0[1] + 3 * mt * mt * t * p1[1] + 3 * mt * t * t * p2[1] + t * t * t * p3[1],
  ];
}

export function willowTexture() {
  const W = 512, H = 1024, c = canvas2d(W, H), g = c.getContext('2d');
  g.clearRect(0, 0, W, H);

  // 冠心微绿
  const crown = g.createRadialGradient(W / 2, H * 0.08, 10, W / 2, H * 0.08, W * 0.7);
  crown.addColorStop(0, 'rgba(104,112,64,0.16)');
  crown.addColorStop(1, 'rgba(104,112,64,0)');
  g.fillStyle = crown;
  g.fillRect(0, 0, W, H);

  // 顶部枝干
  g.strokeStyle = 'rgba(64,52,36,0.85)';
  for (let i = 0; i < 7; i++) {
    const x0 = W / 2 + rr(-60, 60), y0 = H * 0.02;
    g.lineWidth = rr(3, 7);
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(x0 + rr(-80, 80), H * 0.06, x0 + rr(-160, 160), H * 0.12);
    g.stroke();
  }

  for (let i = 0; i < 86; i++) {
    const x0 = W / 2 + rr(-W * 0.47, W * 0.47);
    const edge = Math.abs(x0 - W / 2) / (W * 0.5);
    const y0 = rr(0, H * 0.09) + edge * H * 0.08;
    const len = rr(H * 0.4, H * 0.92) * (1 - edge * 0.28);
    const bend = rr(-42, 42) * (1 - edge * 0.3);
    const p0 = [x0, y0];
    const p1 = [x0 + bend * 0.25, y0 + len * 0.34];
    const p2 = [x0 + bend * 0.85, y0 + len * 0.7];
    const p3 = [x0 + bend, y0 + len];
    const hue = rr(0.19, 0.235);
    const light = rr(0.26, 0.42);
    const col = `hsl(${(hue * 360).toFixed(0)},${(rr(0.22, 0.38) * 100).toFixed(0)}%,${(light * 100).toFixed(0)}%)`;
    g.strokeStyle = col;
    g.globalAlpha = rr(0.65, 1);
    g.lineWidth = rr(1, 2.3);
    g.beginPath();
    g.moveTo(p0[0], p0[1]);
    g.bezierCurveTo(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]);
    g.stroke();
    g.globalAlpha = 1;

    // 叶
    const n = Math.max(6, Math.floor(len / 15));
    for (let k = 0; k < n; k++) {
      const t = 0.06 + (k / n) * 0.94;
      const [px, py] = bezier(p0, p1, p2, p3, t);
      const side = k % 2 ? 1 : -1;
      const ang = rr(-0.9, 0.9);
      g.save();
      g.translate(px + side * rr(2, 7), py);
      g.rotate(ang);
      g.fillStyle = `hsl(${(rr(0.2, 0.25) * 360).toFixed(0)},${(rr(0.24, 0.4) * 100).toFixed(0)}%,${(rr(0.27, 0.46) * 100).toFixed(0)}%)`;
      g.beginPath();
      g.ellipse(0, rr(3, 6), rr(1.6, 3.2), rr(5, 11), 0, 0, 7);
      g.fill();
      g.restore();
    }
  }
  return c;
}

/* ---------------- 街面上的浮土与污渍（叠于石板之上） ---------------- */
export function dirtTexture() {
  const S = 1024, c = canvas2d(S, S), g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  for (let i = 0; i < 30; i++) {
    const x = rr(0, S), y = rr(0, S), rad = rr(60, 260);
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const col = rnd() < 0.5 ? '26,24,20' : '92,84,66';
    gr.addColorStop(0, `rgba(${col},${rr(0.2, 0.45)})`);
    gr.addColorStop(0.6, `rgba(${col},${rr(0.1, 0.24)})`);
    gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, rad, 0, 7);
    g.fill();
  }
  // 扫地痕
  for (let i = 0; i < 40; i++) {
    g.strokeStyle = `rgba(${rnd() < 0.5 ? '20,18,15' : '120,110,90'},${rr(0.03, 0.09)})`;
    g.lineWidth = rr(1, 4);
    g.beginPath();
    const x = rr(0, S), y = rr(0, S);
    g.moveTo(x, y);
    g.quadraticCurveTo(x + rr(-90, 90), y + rr(-40, 40), x + rr(-160, 160), y + rr(-60, 60));
    g.stroke();
  }
  return c;
}

/* ---------------- 灯火光晕 / 月亮 / 星 / 雾 / 茶烟 ---------------- */
export function glowTexture() {
  const S = 128, c = canvas2d(S, S), g = c.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(255,238,196,0.95)');
  gr.addColorStop(0.18, 'rgba(255,206,128,0.55)');
  gr.addColorStop(0.45, 'rgba(255,166,86,0.20)');
  gr.addColorStop(1, 'rgba(255,150,70,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  return c;
}

export function moonTexture() {
  const S = 256, c = canvas2d(S, S), g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  const halo = g.createRadialGradient(S / 2, S / 2, S * 0.06, S / 2, S / 2, S * 0.5);
  halo.addColorStop(0, 'rgba(226,236,248,0.42)');
  halo.addColorStop(0.35, 'rgba(206,222,240,0.16)');
  halo.addColorStop(1, 'rgba(200,216,236,0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, S, S);
  const disc = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * 0.17);
  disc.addColorStop(0, 'rgba(250,250,242,1)');
  disc.addColorStop(0.72, 'rgba(236,240,238,0.96)');
  disc.addColorStop(0.94, 'rgba(220,228,232,0.7)');
  disc.addColorStop(1, 'rgba(214,224,232,0)');
  g.fillStyle = disc;
  g.beginPath();
  g.arc(S / 2, S / 2, S * 0.18, 0, 7);
  g.fill();
  // 月面隐约的灰
  g.globalAlpha = 0.16;
  g.fillStyle = '#9aa6b0';
  g.beginPath();
  g.ellipse(S * 0.47, S * 0.47, S * 0.05, S * 0.045, 0.4, 0, 7);
  g.fill();
  g.beginPath();
  g.ellipse(S * 0.53, S * 0.54, S * 0.035, S * 0.03, 0, 0, 7);
  g.fill();
  return c;
}

export function starTexture() {
  const S = 32, c = canvas2d(S, S), g = c.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(255,255,250,1)');
  gr.addColorStop(0.35, 'rgba(238,244,250,0.7)');
  gr.addColorStop(1, 'rgba(230,240,250,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  return c;
}

export function mistTexture() {
  const S = 512, H = 256, c = canvas2d(S, H), g = c.getContext('2d');
  g.clearRect(0, 0, S, H);
  // 几层柔雾
  for (let i = 0; i < 22; i++) {
    const x = rr(S * 0.1, S * 0.9);
    const y = rr(H * 0.35, H * 0.7);
    const w = rr(90, 260);
    const h = w * rr(0.16, 0.34);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    gr.addColorStop(0, `rgba(244,240,228,${rr(0.10, 0.22)})`);
    gr.addColorStop(0.55, `rgba(238,234,222,${rr(0.04, 0.12)})`);
    gr.addColorStop(1, 'rgba(236,232,220,0)');
    g.save();
    g.translate(x, y);
    g.scale(w, h);
    g.fillStyle = gr;
    g.beginPath();
    g.arc(0, 0, 1, 0, 7);
    g.fill();
    g.restore();
  }
  return c;
}

export function steamTexture() {
  const S = 64, c = canvas2d(S, S), g = c.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(250,248,240,0.55)');
  gr.addColorStop(0.5, 'rgba(246,244,236,0.22)');
  gr.addColorStop(1, 'rgba(244,242,234,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  return c;
}

/* ---------------- UI 用不到的外部资源：无 ---------------- */
