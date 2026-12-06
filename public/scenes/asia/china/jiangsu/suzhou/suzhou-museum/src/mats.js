// 程序化材质：水泥粉墙、铺地、花岗岩、片石、竹叶、云雾……
import * as THREE from 'three';

let _s = 20241204;
export function rnd() { _s = (_s * 1664525 + 1013904223) >>> 0; return _s / 4294967296; }
export const rr = (a = 0, b = 1) => a + (b - a) * rnd();
export const ri = (a, b) => Math.floor(rr(a, b + 1));

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export function texFrom(cv, opt = {}) {
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(opt.rx || 1, opt.ry || 1);
  t.colorSpace = opt.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/* ---------- 白粉墙 ---------- */
export function plasterTexture() {
  const S = 1024, c = canvas(S, S), g = c.getContext('2d');
  g.fillStyle = '#f4f2eb'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 110; i++) {
    const x = rr(0, S), y = rr(0, S), rad = rr(50, 300);
    const v = rnd() < 0.55 ? '255,253,246' : '225,222,213';
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(${v},${rr(0.05, 0.16).toFixed(3)})`);
    gr.addColorStop(1, `rgba(${v},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
  }
  for (let i = 0; i < 22; i++) {
    const x = rr(0, S), w = rr(2, 12), y0 = rr(0, S * 0.4);
    const gr = g.createLinearGradient(x, y0, x, y0 + S * 0.55);
    gr.addColorStop(0, 'rgba(198,193,181,0.12)');
    gr.addColorStop(1, 'rgba(198,193,181,0)');
    g.fillStyle = gr; g.fillRect(x, y0, w, S * 0.55);
  }
  const id = g.getImageData(0, 0, S, S), d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rnd() - 0.5) * 8;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  g.putImageData(id, 0, 0);
  return c;
}

/* ---------- 庭院铺地：大块青石 ---------- */
export function pavingTexture(base = '#b9b5aa', joint = '#87837a') {
  const S = 1024, c = canvas(S, S), g = c.getContext('2d');
  g.fillStyle = joint; g.fillRect(0, 0, S, S);
  const n = 4, cell = S / n, jw = 5;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const v = rr(-9, 9);
    const col = new THREE.Color(base).offsetHSL(rr(-0.012, 0.012), rr(-0.02, 0.02), v / 255);
    g.fillStyle = '#' + col.getHexString();
    g.fillRect(i * cell + jw, j * cell + jw, cell - jw * 2, cell - jw * 2);
    // 石面细斑
    for (let k = 0; k < 220; k++) {
      const a = rr(0.02, 0.09);
      g.fillStyle = rnd() < 0.5 ? `rgba(255,255,250,${a})` : `rgba(60,58,54,${a})`;
      g.fillRect(i * cell + rr(6, cell - 6), j * cell + rr(6, cell - 6), rr(1, 3), rr(1, 3));
    }
    // 水渍
    if (rnd() < 0.4) {
      const gr = g.createRadialGradient(i * cell + cell / 2, j * cell + cell / 2, 10, i * cell + cell / 2, j * cell + cell / 2, cell * 0.5);
      gr.addColorStop(0, 'rgba(70,66,60,0.10)'); gr.addColorStop(1, 'rgba(70,66,60,0)');
      g.fillStyle = gr; g.fillRect(i * cell, j * cell, cell, cell);
    }
  }
  return c;
}

/* ---------- 花岗岩（深灰，用于勒脚、屋面、桥） ---------- */
export function graniteTexture(base = '#3d4145', spread = 0.11) {
  const S = 512, c = canvas(S, S), g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  const id = g.getImageData(0, 0, S, S), d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rnd() - 0.5) * 255 * spread;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  g.putImageData(id, 0, 0);
  for (let k = 0; k < 90; k++) {
    g.fillStyle = `rgba(${ri(200, 235)},${ri(200, 230)},${ri(195, 225)},${rr(0.05, 0.16)})`;
    g.beginPath(); g.arc(rr(0, S), rr(0, S), rr(0.6, 2.2), 0, 7); g.fill();
  }
  return c;
}

/* ---------- 片石：竖向石理 ---------- */
export function slabTexture() {
  const W = 256, H = 512, c = canvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#4b5055'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) {
    const x = rr(0, W), w = rr(1, 7), a = rr(0.04, 0.26);
    g.fillStyle = rnd() < 0.72 ? `rgba(150,158,164,${a})` : `rgba(14,16,18,${a})`;
    g.fillRect(x, rr(-20, H * 0.5), w, rr(H * 0.3, H));
  }
  for (let i = 0; i < 16; i++) {
    g.strokeStyle = `rgba(200,206,210,${rr(0.03, 0.10)})`;
    g.lineWidth = rr(0.6, 2);
    g.beginPath();
    let x = rr(0, W), y = 0;
    g.moveTo(x, y);
    while (y < H) { y += rr(16, 60); x += rr(-9, 9); g.lineTo(x, y); }
    g.stroke();
  }
  const id = g.getImageData(0, 0, W, H), d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rnd() - 0.5) * 10;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  g.putImageData(id, 0, 0);
  return c;
}

/* ---------- 竹叶（小枝，白底靠材质染色） ---------- */
export function leafTexture() {
  const S = 256, c = canvas(S, S), g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  // 细枝
  g.strokeStyle = 'rgba(255,255,255,0.9)';
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(38, 236);
  g.quadraticCurveTo(120, 160, 202, 26);
  g.stroke();
  g.fillStyle = '#ffffff';
  // 沿枝排列的披针形叶
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.6) / 9.6;
    const x = 38 + t * 164 + rr(-4, 4);
    const y = 236 - t * 206;
    const a = (i % 2 ? 1.02 : -1.02) + rr(-0.18, 0.18) - 0.42;
    const len = 78 - i * 4.4, wid = 7.5 - i * 0.16;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(wid, -len * 0.42, rr(-2, 2), -len);
    g.quadraticCurveTo(-wid, -len * 0.42, 0, 0);
    g.fill();
    g.restore();
  }
  // 顶叶
  g.save(); g.translate(202, 26); g.rotate(-0.5);
  g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(6, -34, 0, -66); g.quadraticCurveTo(-6, -34, 0, 0); g.fill();
  g.restore();
  return c;
}

/* ---------- 藤花串（淡紫，用于 instanced cone 的色调） ---------- */



/* ---------- 紫藤复叶（三出复叶，填满画幅） ---------- */
export function wisteriaLeafTexture() {
  const S = 256, c = canvas(S, S), g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  g.strokeStyle = 'rgba(255,255,255,0.65)';
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(128, 236); g.quadraticCurveTo(128, 170, 128, 96); g.stroke();
  g.fillStyle = '#ffffff';
  const leaflet = (x, y, rx, ry, rot) => {
    g.save(); g.translate(x, y); g.rotate(rot);
    g.beginPath();
    g.moveTo(0, ry);
    g.bezierCurveTo(rx, ry * 0.45, rx, -ry * 0.5, 0, -ry);
    g.bezierCurveTo(-rx, -ry * 0.5, -rx, ry * 0.45, 0, ry);
    g.fill(); g.restore();
  };
  leaflet(128, 74, 40, 62, 0);
  leaflet(64, 128, 34, 54, -0.75);
  leaflet(192, 128, 34, 54, 0.75);
  leaflet(46, 196, 28, 44, -1.15);
  leaflet(210, 196, 28, 44, 1.15);
  return c;
}

/* ---------- 水墨立轴（殿内） ---------- */
export function inkScrollTexture() {
  const W = 512, H = 1024, c = canvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#f2ecdb'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 1200; i++) {
    g.fillStyle = `rgba(${ri(150, 210)},${ri(145, 200)},${ri(130, 180)},${rr(0.02, 0.07)})`;
    g.fillRect(rr(0, W), rr(0, H), rr(1, 3), rr(1, 3));
  }
  // 远山淡墨
  for (let k = 0; k < 4; k++) {
    g.fillStyle = `rgba(58,66,72,${0.10 + k * 0.028})`;
    g.beginPath();
    g.moveTo(0, H * (0.55 + k * 0.05));
    for (let x = 0; x <= W; x += 32) {
      g.lineTo(x, H * (0.52 + k * 0.05) - Math.sin(x * 0.012 + k) * 40 - rr(0, 26));
    }
    g.lineTo(W, H * 0.8); g.lineTo(0, H * 0.8); g.closePath(); g.fill();
  }
  // 中景皴擦
  for (let k = 0; k < 3; k++) {
    g.strokeStyle = `rgba(56,62,66,${0.14 + k * 0.05})`;
    g.lineWidth = rr(2, 6);
    g.beginPath();
    g.moveTo(70 + k * 150, H * 0.62);
    for (let x = 70 + k * 150; x < 250 + k * 150; x += 18) {
      g.lineTo(x, H * 0.6 - Math.sin(x * 0.03 + k) * 22 - rr(0, 12));
    }
    g.stroke();
  }
  // 竖向石峰
  const strokes = [[150, 250, 210], [250, 210, 300], [330, 300, 240], [400, 360, 190]];
  for (const [x, y, len] of strokes) {
    const gr = g.createLinearGradient(x, y, x + 26, y + len);
    gr.addColorStop(0, 'rgba(44,50,55,0.72)');
    gr.addColorStop(0.7, 'rgba(44,50,55,0.32)');
    gr.addColorStop(1, 'rgba(44,50,55,0)');
    g.strokeStyle = gr; g.lineWidth = rr(6, 14); g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + rr(-20, 24), y + len * 0.6, x + rr(-12, 14), y + len); g.stroke();
  }
  // 题款
  g.fillStyle = 'rgba(40,38,34,0.5)';
  for (let i = 0; i < 7; i++) g.fillRect(452, 120 + i * 34, 10, 20);
  // 朱印
  g.fillStyle = '#a8412b'; g.fillRect(448, 380, 26, 26);
  g.fillStyle = '#f2ecdb'; g.fillRect(454, 388, 14, 3); g.fillRect(454, 395, 14, 3);
  return c;
}

/* ---------- 粉墙题字：以壁为纸，以石为绘 ---------- */
export function inscriptionTexture() {
  const W = 256, H = 512, c = canvas(W, H), g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const font = '44px "AR PL UKai CN","KaiTi","STKaiti","Noto Serif CJK SC",serif';
  g.font = font;
  g.fillStyle = 'rgba(44,46,44,.66)';
  g.shadowColor = 'rgba(44,46,44,.22)';
  g.shadowBlur = 3;
  const cols = [
    { x: 178, text: '以壁为纸' },
    { x: 108, text: '以石为绘' },
  ];
  for (const col of cols) {
    [...col.text].forEach((ch, i) => g.fillText(ch, col.x, 74 + i * 62));
  }
  // 落款与朱印
  g.shadowBlur = 0;
  g.fillStyle = 'rgba(44,46,44,.42)';
  g.font = '20px "AR PL UKai CN","KaiTi",serif';
  [...'片石山房'].forEach((ch, i) => g.fillText(ch, 214, 330 + i * 26));
  g.fillStyle = 'rgba(156,51,35,.82)';
  g.fillRect(196, 424, 34, 34);
  g.fillStyle = 'rgba(246,240,228,.9)';
  g.font = '17px "AR PL UKai CN","KaiTi",serif';
  g.fillText('博', 213, 434);
  g.fillText('物', 213, 452);
  return c;
}

/* ---------- 墙外树冠（打破墙头天际线） ---------- */
export function treeCrownTexture() {
  const S = 512, c = canvas(S, S), g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  // 枝干
  g.strokeStyle = 'rgba(52,48,38,.55)';
  g.lineWidth = 5;
  g.beginPath(); g.moveTo(256, 500); g.quadraticCurveTo(248, 380, 238, 300); g.stroke();
  g.lineWidth = 2.6;
  g.beginPath(); g.moveTo(244, 360); g.quadraticCurveTo(176, 306, 152, 232); g.stroke();
  g.beginPath(); g.moveTo(246, 336); g.quadraticCurveTo(326, 284, 356, 214); g.stroke();
  g.beginPath(); g.moveTo(240, 310); g.quadraticCurveTo(252, 220, 240, 150); g.stroke();
  // 叶团：小簇密集，边缘留碎
  const pts = [
    [150, 216, 82], [206, 166, 92], [282, 148, 96], [348, 190, 86],
    [382, 246, 74], [308, 226, 88], [238, 252, 84], [186, 284, 70],
    [332, 286, 64], [252, 106, 68], [124, 268, 58], [396, 296, 54],
    [252, 70, 62], [204, 356, 60], [336, 356, 56],
  ];
  for (const [x, y, r] of pts) {
    for (let i = 0; i < 46; i++) {
      const a = rr(0, 6.28), rad = Math.sqrt(rnd()) * r;
      const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad * .78;
      const rr2 = rr(4, 12);
      const l = rr(.18, .34);
      g.save();
      g.translate(px, py);
      g.rotate(a);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, rr2);
      gr.addColorStop(0, `hsla(${rr(72, 100)},${rr(12, 26)}%,${l * 100}%,${rr(.6, .95)})`);
      gr.addColorStop(.65, `hsla(${rr(76, 100)},18%,${l * 88}%,${rr(.4, .65)})`);
      gr.addColorStop(1, 'hsla(92,18%,17%,0)');
      g.fillStyle = gr;
      g.beginPath(); g.ellipse(0, 0, rr2, rr2 * rr(.5, .78), 0, 0, 7); g.fill();
      g.restore();
    }
  }
  // 零星高光叶
  g.fillStyle = 'rgba(206,216,186,.18)';
  for (let i = 0; i < 220; i++) {
    const a = rr(0, 6.28), rad = Math.sqrt(rnd()) * 240;
    g.beginPath();
    g.ellipse(256 + Math.cos(a) * rad, 236 + Math.sin(a) * rad * .7, rr(2, 5), rr(1, 2.6), rr(0, 6.28), 0, 7);
    g.fill();
  }
  return c;
}

/* ---------- 墙脚渐暗（假 AO） ---------- */
export function wallWashTexture() {
  const W = 8, H = 256, c = canvas(W, H), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, 'rgba(60,56,46,0)');
  gr.addColorStop(.55, 'rgba(60,56,46,.10)');
  gr.addColorStop(1, 'rgba(46,43,35,.46)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  return c;
}

/* ---------- 地面落花（紫藤） ---------- */
export function petalTexture() {
  const S = 64, c = canvas(S, S), g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  const gr = g.createRadialGradient(32, 26, 1, 32, 32, 30);
  gr.addColorStop(0, 'rgba(216,200,236,1)');
  gr.addColorStop(.6, 'rgba(172,150,204,.9)');
  gr.addColorStop(1, 'rgba(150,128,184,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.ellipse(32, 32, 20, 11, .5, 0, 7);
  g.fill();
  return c;
}

export function aoTexture() {
  const S = 256, c = canvas(S, S), g = c.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)');
  gr.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  return c;
}

/* ---------- 云雾（片石山前的薄雾） ---------- */
export function mistTexture() {
  const W = 512, H = 256, c = canvas(W, H), g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  for (let i = 0; i < 46; i++) {
    const x = rr(30, W - 30), y = rr(H * 0.3, H * 0.8), r = rr(30, 100);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(255,255,255,${rr(0.05, 0.13)})`);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  return c;
}

/* ---------- 天空渐变 ---------- */
export function skyTexture() {
  const c = canvas(8, 512), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0.00, '#8fb4cd');
  gr.addColorStop(0.32, '#bfd4e0');
  gr.addColorStop(0.55, '#e4e8e6');
  gr.addColorStop(0.72, '#f4efe4');
  gr.addColorStop(1.00, '#efe7d8');
  g.fillStyle = gr; g.fillRect(0, 0, 8, 512);
  return c;
}

/* ---------- 远处树影（墙外的留白） ---------- */
export function treelineTexture() {
  const W = 2048, H = 256, c = canvas(W, H), g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) {
    const x = rr(0, W), y = H - rr(0, 70), r = rr(24, 90);
    g.fillStyle = `rgba(96,110,92,${rr(0.05, 0.16)})`;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  g.fillStyle = 'rgba(96,110,92,0.10)';
  g.fillRect(0, H - 24, W, 24);
  return c;
}
