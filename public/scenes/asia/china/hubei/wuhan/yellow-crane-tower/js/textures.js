

/* ================================================================== *
 *  黄鹤楼 · 程序化材质库
 *  所有贴图在运行时用 canvas 绘制，无外部图片依赖
 * ================================================================== */

const cache = new Map();
const memo = (key, fn) => {
  if (!cache.has(key)) cache.set(key, fn());
  return cache.get(key);
};

/* ------------------------------------------------------------------ *
 *  琉璃瓦 —— 金黄色筒瓦，纵向瓦垄 + 横向叠压
 * ------------------------------------------------------------------ */
const tileTexture = () => memo('tile', () => texture(512, 512, (g, w, h) => {
  const r = mulberry32(11);
  // base glaze
  const bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#f0a82c');
  bg.addColorStop(0.45, '#ffc14a');
  bg.addColorStop(1, '#eea028');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);

  const cw = 32;                        // 一条瓦垄宽
  for (let x = 0; x < w; x += cw) {
    // 筒瓦圆柱面明暗
    const lg = g.createLinearGradient(x, 0, x + cw, 0);
    lg.addColorStop(0, 'rgba(140,76,10,0.38)');
    lg.addColorStop(0.18, 'rgba(255,214,120,0.30)');
    lg.addColorStop(0.42, 'rgba(255,240,190,0.55)');
    lg.addColorStop(0.62, 'rgba(255,210,120,0.22)');
    lg.addColorStop(1, 'rgba(130,68,8,0.42)');
    g.fillStyle = lg; g.fillRect(x, 0, cw, h);

    // 瓦片横向叠缝
    for (let y = ((x / cw) % 2) * 24; y < h; y += 52) {
      g.fillStyle = 'rgba(120,64,6,0.28)';
      g.fillRect(x, y, cw, 3);
      g.fillStyle = 'rgba(255,226,150,0.35)';
      g.fillRect(x, y + 3, cw, 2);
    }
    // 高光竖线
    g.fillStyle = 'rgba(255,244,205,0.35)';
    g.fillRect(x + cw * 0.40, 0, 2, h);
  }

  // 岁月与窑变
  for (let i = 0; i < 2200; i++) {
    g.globalAlpha = 0.03 + r() * 0.07;
    g.fillStyle = r() > 0.5 ? '#8a4a08' : '#fff0c0';
    g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 8);
  }
  g.globalAlpha = 1;
}, { repeat: [3, 2] }));

/* 屋顶底面：椽子 + 望板 */
const soffitTexture = () => memo('soffit', () => texture(256, 256, (g, w, h) => {
  g.fillStyle = '#3c1d16'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 32) {
    g.fillStyle = '#7d3526'; g.fillRect(x + 6, 0, 16, h);
    g.fillStyle = 'rgba(255,190,120,0.18)'; g.fillRect(x + 6, 0, 3, h);
  }
  g.fillStyle = 'rgba(0,0,0,0.35)';
  for (let y = 0; y < h; y += 64) g.fillRect(0, y, w, 4);
}, { repeat: [6, 1] }));

/* ------------------------------------------------------------------ *
 *  朱漆木纹
 * ------------------------------------------------------------------ */
const lacquerTexture = () => memo('lacquer', () => texture(256, 256, (g, w, h) => {
  g.fillStyle = '#a33527'; g.fillRect(0, 0, w, h);
  const r = mulberry32(5);
  for (let i = 0; i < 90; i++) {
    g.strokeStyle = `rgba(${r() > 0.5 ? '178,58,40' : '104,26,18'},${0.05 + r() * 0.12})`;
    g.lineWidth = 0.6 + r() * 2.2;
    g.beginPath();
    let y = r() * h;
    g.moveTo(0, y);
    for (let x = 0; x <= w; x += 24) { y += (r() - 0.5) * 4; g.lineTo(x, y); }
    g.stroke();
  }
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, 'rgba(255,190,140,0.10)');
  gr.addColorStop(0.5, 'rgba(0,0,0,0)');
  gr.addColorStop(1, 'rgba(0,0,0,0.16)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
}, { repeat: [1, 1] }));

/* ------------------------------------------------------------------ *
 *  额枋彩画 —— 青绿旋子 + 沥粉贴金
 * ------------------------------------------------------------------ */
const beamTexture = () => memo('beam', () => texture(512, 128, (g, w, h) => {
  g.fillStyle = '#6f1f18'; g.fillRect(0, 0, w, h);
  // 上下金边
  g.fillStyle = '#d9a441'; g.fillRect(0, 4, w, 5); g.fillRect(0, h - 9, w, 5);
  g.fillStyle = '#f3d68a'; g.fillRect(0, 9, w, 2); g.fillRect(0, h - 11, w, 2);

  const panelW = 128;
  for (let i = 0; i < w / panelW; i++) {
    const x = i * panelW;
    // 青绿底
    g.fillStyle = i % 2 ? '#20485e' : '#1f5a4c';
    roundRect(g, x + 10, 20, panelW - 20, h - 40, 6); g.fill();
    g.strokeStyle = 'rgba(240,205,130,0.65)'; g.lineWidth = 2; g.stroke();

    // 旋子花心
    const cx = x + panelW / 2, cy = h / 2;
    for (let k = 3; k >= 1; k--) {
      g.beginPath(); g.arc(cx, cy, 9 * k, 0, Math.PI * 2);
      g.strokeStyle = k === 1 ? '#f0cd82' : 'rgba(220,240,235,0.55)';
      g.lineWidth = k === 1 ? 2.2 : 1.4; g.stroke();
    }
    g.fillStyle = '#e8c15c'; g.beginPath(); g.arc(cx, cy, 5, 0, Math.PI * 2); g.fill();
    // 两侧云纹
    g.strokeStyle = 'rgba(230,220,200,0.35)'; g.lineWidth = 1.6;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.arc(cx + s * 34, cy, 9, 0.4, Math.PI * 1.5);
      g.stroke();
    }
  }
}, { repeat: [2, 1] }));

/* 斗栱带：在檐下形成密集的托举感 */
const bracketTexture = () => memo('bracket', () => texture(512, 128, (g, w, h) => {
  g.fillStyle = '#5c1a14'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1f4f5e'; g.fillRect(0, h * 0.18, w, h * 0.64);
  const bw = 64;
  for (let i = 0; i < w / bw; i++) {
    const x = i * bw;
    g.fillStyle = '#8d2a20'; g.fillRect(x + 6, 6, bw - 12, h - 12);
    g.fillStyle = '#e3c27a';
    g.fillRect(x + 10, h * 0.32, bw - 20, 7);      // 栱
    g.fillRect(x + bw / 2 - 6, 8, 12, h * 0.8);    // 斗
    g.fillStyle = '#2f6f86'; g.fillRect(x + 14, h * 0.6, bw - 28, 8);
    g.fillStyle = 'rgba(255,240,200,0.5)'; g.fillRect(x + 10, h * 0.32, bw - 20, 2);
  }
  g.fillStyle = '#d9a441'; g.fillRect(0, 0, w, 4); g.fillRect(0, h - 4, w, 4);
}, { repeat: [3, 1] }));

/* ------------------------------------------------------------------ *
 *  隔扇门窗 —— 棂花格心，内透暖光
 * ------------------------------------------------------------------ */
function drawLattice(g, w, h, lit) {
  // 4 扇门芯，每扇上部格心、下部裙板
  const bays = 4, bw = w / bays;
  g.fillStyle = lit ? '#2a130d' : '#3a1a12';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < bays; i++) {
    const x = i * bw;
    // 门框
    g.strokeStyle = '#6e2418'; g.lineWidth = 10;
    g.strokeRect(x + 6, 6, bw - 12, h - 12);
    // 格心区域
    const gx = x + 18, gy = h * 0.10, gw = bw - 36, gh = h * 0.58;
    const glow = g.createLinearGradient(0, gy, 0, gy + gh);
    if (lit) {
      glow.addColorStop(0, '#ffd79a'); glow.addColorStop(0.45, '#f6b56a'); glow.addColorStop(1, '#c97e3c');
    } else {
      glow.addColorStop(0, '#5a2a1c'); glow.addColorStop(0.5, '#3a1a12'); glow.addColorStop(1, '#2a110c');
    }
    g.fillStyle = glow; g.fillRect(gx, gy, gw, gh);
    // 棂条：步步锦
    g.strokeStyle = lit ? '#7a2c1d' : '#8a3a24'; g.lineWidth = 5;
    g.strokeRect(gx, gy, gw, gh);
    g.lineWidth = 3;
    const step = 22;
    for (let yy = gy + step; yy < gy + gh; yy += step) {
      g.beginPath(); g.moveTo(gx, yy); g.lineTo(gx + gw, yy); g.stroke();
    }
    for (let xx = gx + step; xx < gx + gw; xx += step) {
      g.beginPath(); g.moveTo(xx, gy); g.lineTo(xx, gy + gh); g.stroke();
    }
    // 团花结子
    g.strokeStyle = lit ? '#8f3624' : '#9b4830'; g.lineWidth = 4;
    g.beginPath(); g.arc(gx + gw / 2, gy + gh / 2, Math.min(gw, gh) * 0.16, 0, Math.PI * 2); g.stroke();
    // 裙板
    const sg = g.createLinearGradient(0, h * 0.72, 0, h - 10);
    sg.addColorStop(0, lit ? '#57241a' : '#4a2017'); sg.addColorStop(1, '#30120c');
    g.fillStyle = sg;
    roundRect(g, x + 20, h * 0.72, bw - 40, h * 0.22, 4); g.fill();
    g.strokeStyle = '#7a2c1d'; g.lineWidth = 3; g.stroke();
    // 裙板贴金团花
    g.fillStyle = 'rgba(214,168,86,0.8)';
    g.beginPath(); g.arc(x + bw / 2, h * 0.83, Math.min(bw * 0.12, 9), 0, Math.PI * 2); g.fill();
  }
  // 横枋
  g.fillStyle = '#6e2418'; g.fillRect(0, 0, w, 12);
  g.fillStyle = '#d9a441'; g.fillRect(0, h * 0.685, w, 4);
}
const latticeTexture = () => memo('lattice', () => {
  const { c, g } = canvas2d(512, 512);
  drawLattice(g, 512, 512, false);
  return texFromCanvas(c, { repeat: [1, 1] });
});
const latticeGlowTexture = () => memo('latticeGlow', () => {
  const { c, g } = canvas2d(512, 512);
  drawLattice(g, 512, 512, true);
  return texFromCanvas(c, { repeat: [1, 1] });
});

/* ------------------------------------------------------------------ *
 *  石材：汉白玉 / 花岗岩铺地
 * ------------------------------------------------------------------ */
const marbleTexture = () => memo('marble', () => texture(512, 512, (g, w, h) => {
  g.fillStyle = '#efeade'; g.fillRect(0, 0, w, h);
  const r = mulberry32(21);
  for (let i = 0; i < 26; i++) {
    g.strokeStyle = `rgba(150,150,145,${0.05 + r() * 0.10})`;
    g.lineWidth = 0.7 + r() * 1.6;
    g.beginPath();
    let x = r() * w, y = r() * h;
    g.moveTo(x, y);
    for (let k = 0; k < 7; k++) { x += (r() - 0.3) * 70; y += (r() - 0.5) * 40; g.lineTo(x, y); }
    g.stroke();
  }
  speckle(g, w, h, 500, '#9a968c', 0.08, 1.2, 3);
  // 石缝
  g.strokeStyle = 'rgba(120,116,106,0.35)'; g.lineWidth = 2;
  g.strokeRect(0, 0, w, h);
}, { repeat: [1, 1] }));

const stoneTexture = () => memo('stone', () => texture(512, 512, (g, w, h) => {
  g.fillStyle = '#c6bfae'; g.fillRect(0, 0, w, h);
  const r = mulberry32(33);
  const n = 4, s = w / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    g.fillStyle = `rgba(${190 + r() * 30},${182 + r() * 26},${162 + r() * 26},0.9)`;
    g.fillRect(x * s + 2, y * s + 2, s - 4, s - 4);
  }
  speckle(g, w, h, 1600, '#8c8474', 0.16, 1.6, 9);
  g.strokeStyle = 'rgba(110,102,90,0.4)'; g.lineWidth = 3;
  for (let i = 0; i <= n; i++) {
    g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.stroke();
    g.beginPath(); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke();
  }
}, { repeat: [1, 1] }));

/* 景区铺地（更大的石板，带人字纹边） */
const pavingTexture = () => memo('paving', () => texture(512, 512, (g, w, h) => {
  g.fillStyle = '#bdb5a2'; g.fillRect(0, 0, w, h);
  const r = mulberry32(44);
  const s = 128;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const v = 176 + r() * 26;
    g.fillStyle = `rgb(${v},${v - 6},${v - 22})`;
    g.fillRect(x * s + 3, y * s + 3, s - 6, s - 6);
  }
  speckle(g, w, h, 900, '#8f8776', 0.16, 1.8, 12);
  g.strokeStyle = 'rgba(105,98,84,0.45)'; g.lineWidth = 4;
  for (let i = 0; i <= 4; i++) {
    g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.stroke();
    g.beginPath(); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke();
  }
}, { repeat: [1, 1] }));

/* ------------------------------------------------------------------ *
 *  檐下木栏杆（万字回纹）
 * ------------------------------------------------------------------ */
const railingTexture = () => memo('railing', () => texture(256, 128, (g, w, h) => {
  g.fillStyle = '#5d1c13'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#8c2f22'; g.lineWidth = 8;
  g.strokeRect(4, 4, w - 8, h - 8);
  g.strokeStyle = 'rgba(222,178,96,0.9)'; g.lineWidth = 3;
  g.strokeRect(16, 16, w - 32, h - 32);
  // 回纹
  g.strokeStyle = 'rgba(210,160,80,0.75)'; g.lineWidth = 2.4;
  const step = 32;
  for (let x = 26; x < w - 26; x += step) {
    g.beginPath();
    g.moveTo(x + 4, 34); g.lineTo(x + 4, 96); g.lineTo(x + 24, 96);
    g.lineTo(x + 24, 52); g.lineTo(x + 12, 52); g.lineTo(x + 12, 78);
    g.stroke();
  }
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, h - 12, w, 12);
}, { repeat: [4, 1] }));

/* ------------------------------------------------------------------ *
 *  匾额 / 楹联
 * ------------------------------------------------------------------ */
function plaqueTexture(text, {
  w = 1024, h = 300, bg = '#14100d', fg = '#e8c25a', border = '#b8892f',
  vertical = false, font = '"Ma Shan Zheng","STKaiti","KaiTi","AR PL UKai CN",serif',
  sub = null,
} = {}) {
  const key = `plaque:${text}:${w}:${h}:${vertical}`;
  return memo(key, () => texture(w, h, (g) => {
    // 匾底
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#241a12'); grad.addColorStop(0.5, bg); grad.addColorStop(1, '#0e0a07');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    // 边框
    g.strokeStyle = border; g.lineWidth = Math.max(6, w * 0.012);
    g.strokeRect(g.lineWidth, g.lineWidth, w - g.lineWidth * 2, h - g.lineWidth * 2);
    g.strokeStyle = 'rgba(240,205,130,0.55)'; g.lineWidth = Math.max(2, w * 0.004);
    g.strokeRect(w * 0.035, h * 0.055, w * 0.93, h * 0.89);

    g.fillStyle = fg;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(255,205,110,0.45)'; g.shadowBlur = 16;
    if (vertical) {
      const chars = [...text];
      const fs = Math.min(w * 0.62, (h * 0.9) / chars.length);
      g.font = `${fs}px ${font}`;
      const step = (h * 0.86) / chars.length;
      chars.forEach((ch, i) => g.fillText(ch, w / 2, h * 0.07 + step * (i + 0.5)));
    } else {
      const chars = [...text];
      const fs = Math.min(h * 0.62, (w * 0.86) / chars.length);
      g.font = `${fs}px ${font}`;
      const step = (w * 0.88) / chars.length;
      chars.forEach((ch, i) => g.fillText(ch, w * 0.06 + step * (i + 0.5), h * (sub ? 0.47 : 0.52)));
      if (sub) {
        g.shadowBlur = 0; g.fillStyle = 'rgba(230,200,140,0.75)';
        g.font = `${h * 0.13}px "Noto Serif SC",serif`;
        g.fillText(sub, w / 2, h * 0.84);
      }
    }
  }, { wrap: THREE.ClampToEdgeWrapping }));
}

/* ------------------------------------------------------------------ *
 *  壁画《白云黄鹤》—— 写意石绿山水 + 白鹤
 * ------------------------------------------------------------------ */
const muralTexture = () => memo('mural', () => texture(1024, 640, (g, w, h) => {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#2c5b6e'); sky.addColorStop(0.45, '#5f9a94');
  sky.addColorStop(0.72, '#d9b96a'); sky.addColorStop(1, '#8a5c2c');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);

  // 云
  const r = mulberry32(77);
  for (let i = 0; i < 26; i++) {
    const x = r() * w, y = h * (0.1 + r() * 0.55), s = 40 + r() * 130;
    const gr = g.createRadialGradient(x, y, 0, x, y, s);
    gr.addColorStop(0, 'rgba(250,240,215,0.34)');
    gr.addColorStop(1, 'rgba(250,240,215,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill();
  }
  // 远山
  g.fillStyle = 'rgba(40,80,84,0.55)';
  g.beginPath(); g.moveTo(0, h * 0.62);
  for (let x = 0; x <= w; x += 40) g.lineTo(x, h * 0.62 - Math.sin(x * 0.012) * 34 - Math.sin(x * 0.031) * 14);
  g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.fill();
  // 江水
  const wg = g.createLinearGradient(0, h * 0.7, 0, h);
  wg.addColorStop(0, 'rgba(120,150,140,0.75)'); wg.addColorStop(1, 'rgba(40,70,80,0.9)');
  g.fillStyle = wg; g.fillRect(0, h * 0.72, w, h * 0.28);
  g.strokeStyle = 'rgba(240,225,180,0.28)'; g.lineWidth = 2;
  for (let i = 0; i < 22; i++) {
    const y = h * 0.74 + i * 11;
    g.beginPath(); g.moveTo(r() * 200, y); g.lineTo(w - r() * 200, y); g.stroke();
  }
  // 楼影
  g.fillStyle = 'rgba(190,130,40,0.85)';
  const tx = w * 0.52, ty = h * 0.62;
  g.fillRect(tx - 40, ty - 10, 80, 60);
  for (let i = 0; i < 4; i++) {
    const ww = 110 - i * 18, yy = ty - 10 - i * 34;
    g.beginPath(); g.moveTo(tx - ww / 2, yy); g.lineTo(tx, yy - 26); g.lineTo(tx + ww / 2, yy); g.closePath(); g.fill();
  }
  // 白鹤
  g.strokeStyle = 'rgba(255,250,238,0.9)'; g.fillStyle = 'rgba(255,250,238,0.9)';
  for (let i = 0; i < 4; i++) {
    const x = w * (0.16 + i * 0.17), y = h * (0.18 + (i % 2) * 0.1), s = 26 + r() * 18;
    g.beginPath();
    g.moveTo(x - s, y); g.quadraticCurveTo(x - s * 0.3, y - s * 0.65, x, y);
    g.quadraticCurveTo(x + s * 0.3, y - s * 0.65, x + s, y);
    g.quadraticCurveTo(x + s * 0.2, y + s * 0.18, x, y);
    g.quadraticCurveTo(x - s * 0.2, y + s * 0.18, x - s, y);
    g.fill();
    g.beginPath(); g.arc(x + s * 1.05, y - s * 0.06, 2.6, 0, Math.PI * 2); g.fill();
  }
  // 印章
  g.fillStyle = '#b23a2c'; roundRect(g, w - 90, 40, 42, 42, 4); g.fill();
  g.fillStyle = '#f6e9cf'; g.font = '26px "Noto Serif SC",serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('鹤', w - 69, 62);
}, { wrap: THREE.ClampToEdgeWrapping }));

/* ------------------------------------------------------------------ *
 *  城市楼宇窗格（白昼 / 夜间发光共用）
 * ------------------------------------------------------------------ */
const buildingTexture = () => memo('building', () => texture(256, 512, (g, w, h) => {
  g.fillStyle = '#cfd3cf'; g.fillRect(0, 0, w, h);
  const r = mulberry32(88);
  const cols = 8, rows = 18;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const lit = r() < 0.35;
      g.fillStyle = lit ? 'rgba(255,224,168,0.95)' : `rgba(${70 + r() * 40},${90 + r() * 40},${110 + r() * 50},0.9)`;
      g.fillRect(x * 32 + 7, y * 28 + 8, 18, 14);
    }
  }
  g.fillStyle = 'rgba(255,255,255,0.25)';
  for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 2, h);
  for (let y = 0; y < h; y += 28) g.fillRect(0, y, w, 2);
}, { repeat: [1, 1] }));

const buildingEmissive = () => memo('buildingE', () => texture(256, 512, (g, w, h) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  const r = mulberry32(88);
  const cols = 8, rows = 18;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (r() < 0.35) { g.fillStyle = '#ffd79a'; g.fillRect(x * 32 + 7, y * 28 + 8, 18, 14); }
  }
}, { repeat: [1, 1] }));

/* ------------------------------------------------------------------ *
 *  植被 / 土地
 * ------------------------------------------------------------------ */
const grassTexture = () => memo('grass', () => texture(512, 512, (g, w, h) => {
  g.fillStyle = '#7c9a4c'; g.fillRect(0, 0, w, h);
  const r = mulberry32(101);
  for (let i = 0; i < 5000; i++) {
    g.fillStyle = `rgba(${50 + r() * 80},${90 + r() * 80},${40 + r() * 50},${0.05 + r() * 0.25})`;
    g.fillRect(r() * w, r() * h, 1 + r() * 5, 1 + r() * 4);
  }
  for (let i = 0; i < 500; i++) {
    g.strokeStyle = `rgba(${90 + r() * 60},${120 + r() * 60},${50 + r() * 30},0.25)`;
    g.lineWidth = 1;
    const x = r() * w, y = r() * h;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 4, y - 2 - r() * 5); g.stroke();
  }
}, { repeat: [26, 26] }));

/* 云朵 sprite */
const cloudTexture = () => memo('cloud', () => texture(512, 512, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  const r = mulberry32(202);
  for (let i = 0; i < 26; i++) {
    const x = w * (0.2 + r() * 0.6), y = h * (0.4 + r() * 0.3), s = 40 + r() * 120;
    const gr = g.createRadialGradient(x, y - s * 0.15, 0, x, y, s);
    gr.addColorStop(0, 'rgba(255,255,255,0.55)');
    gr.addColorStop(0.55, 'rgba(246,250,255,0.28)');
    gr.addColorStop(1, 'rgba(240,248,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill();
  }
}, { wrap: THREE.ClampToEdgeWrapping }));

/* 花瓣贴图 */
const petalTexture = () => memo('petal', () => texture(64, 64, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,240,246,1)');
  gr.addColorStop(0.6, 'rgba(250,210,224,0.95)');
  gr.addColorStop(1, 'rgba(246,190,210,0)');
  g.fillStyle = gr;
  g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.44, h * 0.3, -0.5, 0, Math.PI * 2); g.fill();
}, { wrap: THREE.ClampToEdgeWrapping }));

/* 瓦当/滴水 檐口 */
const eaveTexture = () => memo('eave', () => texture(256, 64, (g, w, h) => {
  g.fillStyle = '#a95e14'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 32) {
    g.fillStyle = '#c9771c'; g.beginPath(); g.arc(x + 16, h * 0.55, 11, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f0c25c'; g.beginPath(); g.arc(x + 16, h * 0.55, 7, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#7a3c08'; g.beginPath(); g.arc(x + 16, h * 0.55, 3, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = 'rgba(255,230,170,0.6)'; g.fillRect(0, 0, w, 4);
  g.fillStyle = 'rgba(80,40,4,0.6)'; g.fillRect(0, h - 6, w, 6);
}, { repeat: [8, 1] }));
