// 壁画贴图工厂：四壁、四披、藻井、甬道、崖面、发光图和地面
import * as THREE from 'three';
import { C, canvas, plasterBase, age, mulberry32, rand, clamp, TAU } from './util.js';
import {
  thousandBuddhaField, drawScrollVine, drawBeadBand, drawLozengeBand,
  drawValance, drawBaoxiang, drawCloud, drawFlameArch, drawKhushuBand,
  drawTeachingScene, drawDonors, SCHEMES, drawBuddha
} from './patterns.js';

const mkTex = (cv, srgb = true) => {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 4;
  t.flipY = true;
  return t;
};

// ——— 主室墙面：上卷草、中千佛、下壸门，正中说法图 ———
function makeWallTexture(seed, opts = {}) {
  const W = 2048, H = 1024;
  const cv = canvas(W, H);
  const ctx = cv.getContext('2d');
  plasterBase(ctx, W, H, seed, '#b7a07c');
  const topH = 132;
  const dadoH = 228;
  const fieldY = topH + 22;
  const fieldH = H - dadoH - fieldY;
  drawScrollVine(ctx, 0, 0, W, topH, seed + 1);
  drawBeadBand(ctx, 0, topH, W, 26, seed + 2);
  // 千佛底色和阵列
  thousandBuddhaField(ctx, 0, fieldY, W, fieldH, seed + 3, 60);
  // 说法图
  if (opts.teaching !== false) {
    const sw = 820, sh = 700;
    const sc = canvas(sw, sh);
    drawTeachingScene(sc.getContext('2d'), sw, sh, seed + 4);
    const sx = (W - sw) / 2, sy = H - dadoH - sh + 34;
    // 外框
    ctx.save();
    ctx.fillStyle = '#6e3528';
    ctx.fillRect(sx - 14, sy - 14, sw + 28, sh + 28);
    ctx.strokeStyle = 'rgba(236,224,194,.7)'; ctx.lineWidth = 5;
    ctx.strokeRect(sx - 9, sy - 9, sw + 18, sh + 18);
    ctx.drawImage(sc, sx, sy);
    ctx.restore();
    // 华盖上方小飞天或云
    drawCloud(ctx, sx + sw * .18, sy - 46, 34, seed + 5, { fill: C.blue2, edge: 'rgba(238,226,198,.6)' });
    drawCloud(ctx, sx + sw * .82, sy - 50, 30, seed + 6, { fill: C.green2, edge: 'rgba(238,226,198,.6)', flip: true });
  }
  drawKhushuBand(ctx, 0, H - dadoH, W, dadoH, seed + 7);
  // 边饰
  for (const xx of [0, W - 26]) {
    ctx.fillStyle = 'rgba(86,42,30,.85)'; ctx.fillRect(xx, 0, 26, H);
    for (let y = 0; y < H; y += 26) {
      ctx.beginPath(); ctx.arc(xx + 13, y + 13, 5, 0, TAU);
      if (y % 52 === 0) { ctx.fillStyle = C.chalk; ctx.fill(); }
    }
  }
  age(ctx, W, H, seed + 11, 1.05);
  return cv;
}

// 东壁：门洞 + 门上七佛
function makeEastWallTexture(seed) {
  const W = 2048, H = 1024;
  const cv = canvas(W, H);
  const ctx = cv.getContext('2d');
  plasterBase(ctx, W, H, seed, '#b7a07c');
  const topH = 132, dadoH = 228;
  drawScrollVine(ctx, 0, 0, W, topH, seed + 1);
  drawBeadBand(ctx, 0, topH, W, 26, seed + 2);
  thousandBuddhaField(ctx, 0, topH + 22, W, H - dadoH - topH - 22, seed + 3, 58);
  // 门上七佛：世界坐标门高 2.7、墙高 4.2，画在 2.9~3.85m 处
  const bandTop = H * (1 - 3.9 / 4.2), bandH = H * (0.95 / 4.2);
  ctx.fillStyle = 'rgba(108,52,38,.85)';
  const bx = W * .5 - 470, bw = 940;
  ctx.fillRect(bx, bandTop - 12, bw, bandH + 20);
  ctx.strokeStyle = C.chalk; ctx.lineWidth = 3;
  ctx.strokeRect(bx + 3, bandTop - 9, bw - 6, bandH + 14);
  for (let i = 0; i < 7; i++) {
    const cx = bx + (i + .5) * bw / 7;
    ctx.save();
    ctx.globalAlpha = .95;
    drawBuddha(ctx, cx, bandTop + bandH * .54, bandH * .76, SCHEMES[(i + 1) % 4]);
    ctx.restore();
  }
  // 门洞两侧供桌/幡
  drawKhushuBand(ctx, 0, H - dadoH, W, dadoH, seed + 7);
  // 门洞区域清空（几何上开门）
  const dw = W * (1.8 / 8), dh = H * (2.7 / 4.2);
  age(ctx, W, H, seed + 12, .95);
  ctx.clearRect(W / 2 - dw / 2, H - dh, dw, dh);
  return cv;
}

// 西壁：上卷草、千佛、壸门；中央拱龛，龛楣火焰纹
function makeWestWallTexture(seed) {
  const W = 2048, H = 1024;
  const cv = canvas(W, H);
  const ctx = cv.getContext('2d');
  plasterBase(ctx, W, H, seed, '#b39b78');
  const topH = 120, dadoH = 170;
  drawScrollVine(ctx, 0, 0, W, topH, seed + 1);
  drawBeadBand(ctx, 0, topH, W, 24, seed + 2);
  thousandBuddhaField(ctx, 0, topH + 20, W, H - dadoH - topH - 20, seed + 3, 56);
  drawKhushuBand(ctx, 0, H - dadoH, W, dadoH, seed + 4);
  // 拱龛几何：x ±1.6，券脚 y=2.3，券顶 y=3.9
  const cx = W / 2;
  const spring = H * (1 - 2.3 / 4.2);
  const R = W * (1.6 / 8);
  // 龛内暗部（几何体遮住，仅作边缘）
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - R, H);
  ctx.lineTo(cx - R, spring);
  ctx.arc(cx, spring, R, Math.PI, TAU);
  ctx.lineTo(cx + R, H);
  ctx.closePath();
  ctx.fillStyle = '#2a1d18'; ctx.fill();
  ctx.restore();
  // 火焰龛楣
  ctx.save();
  ctx.globalAlpha = .95;
  drawFlameArch(ctx, cx, spring, R + 4, R + 4, W * .022, seed + 5);
  ctx.restore();
  // 龛脚两旁的联珠立柱
  for (const sgn of [-1, 1]) {
    const px = cx + sgn * (R + 52);
    ctx.fillStyle = 'rgba(100,48,34,.9)';
    ctx.fillRect(px - 16, spring - 20, 32, H - dadoH - spring + 20);
    for (let y = spring; y < H - dadoH; y += 30) {
      ctx.beginPath(); ctx.arc(px, y, 7, 0, TAU);
      ctx.fillStyle = Math.round(y / 30) % 2 ? C.chalk : C.blue3; ctx.fill();
    }
  }
  age(ctx, W, H, seed + 13, 1.0);
  return cv;
}

// 龛内背壁
function makeNicheBackTexture(seed) {
  const W = 768, H = 768;
  const cv = canvas(W, H);
  const ctx = cv.getContext('2d');
  const rn = mulberry32(seed + 21);
  ctx.fillStyle = '#5c2f25'; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) {
    const x = rn() * W, y = rn() * H;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 120);
    g.addColorStop(0, 'rgba(180,110,70,.06)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 120, 0, TAU); ctx.fill();
  }
  const cx = W * .5, cy = H * .46;
  // 背光
  for (let i = 3; i >= 0; i--) {
    ctx.beginPath(); ctx.arc(cx, cy, W * (.19 + i * .035), 0, TAU);
    ctx.fillStyle = [C.red, C.blue, C.green, C.chalk][i];
    ctx.globalAlpha = .28 + i * .06; ctx.fill();
    ctx.strokeStyle = 'rgba(236,224,194,.5)'; ctx.lineWidth = 3; ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // 背光火焰
  for (let i = 0; i < 28; i++) {
    const a = i / 28 * TAU;
    const r0 = W * .33, r1 = W * (.38 + rn() * .06);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a - .06) * r0, cy + Math.sin(a - .06) * r0);
    ctx.quadraticCurveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1,
      cx + Math.cos(a + .06) * r0, cy + Math.sin(a + .06) * r0);
    ctx.fillStyle = [C.red3, C.green2, C.blue2, C.chalk2][i % 4];
    ctx.fill();
  }
  // 云
  drawCloud(ctx, W * .18, H * .22, 42, seed + 1, { fill: C.blue2, edge: 'rgba(238,226,198,.6)' });
  drawCloud(ctx, W * .82, H * .26, 36, seed + 2, { fill: C.green2, edge: 'rgba(238,226,198,.6)', flip: true });
  // 散花
  const rr = mulberry32(seed + 9);
  for (let i = 0; i < 90; i++) {
    ctx.beginPath(); ctx.arc(rr() * W, rr() * H, 2 + rr() * 3, 0, TAU);
    ctx.fillStyle = [C.chalk, C.red3, C.green3, C.blue2][i % 4];
    ctx.globalAlpha = .5; ctx.fill();
  }
  ctx.globalAlpha = 1;
  age(ctx, W, H, seed + 5, .5);
  return cv;
}

// 甬道侧壁
function makeCorridorTexture(seed) {
  const W = 1024, H = 512;
  const cv = canvas(W, H);
  const ctx = cv.getContext('2d');
  plasterBase(ctx, W, H, seed, '#ab906e');
  drawScrollVine(ctx, 0, 0, W, 78, seed + 1);
  drawBeadBand(ctx, 0, 78, W, 20, seed + 2);
  thousandBuddhaField(ctx, 0, 102, W, 290, seed + 3, 52);
  drawDonors(ctx, 0, 400, W, 78, seed + 4, 9);
  ctx.fillStyle = 'rgba(86,42,30,.9)';
  ctx.fillRect(0, 478, W, 34);
  // 每隔一段一盏壁灯龛
  for (const x of [W * .33, W * .66]) {
    ctx.beginPath();
    ctx.moveTo(x - 34, 470); ctx.lineTo(x - 34, 430);
    ctx.arc(x, 430, 34, Math.PI, TAU); ctx.lineTo(x + 34, 470);
    ctx.closePath(); ctx.fillStyle = '#3b2b21'; ctx.fill();
    ctx.strokeStyle = 'rgba(236,224,194,.5)'; ctx.lineWidth = 2; ctx.stroke();
  }
  age(ctx, W, H, seed + 6, .9);
  return cv;
}

// 四披（梯形）贴图：上沿垂幔，满铺千佛；按物理宽度做横向压缩补偿
function makeSlopeTexture(seed) {
  const W = 2048, H = 900;
  const cv = canvas(W, H);
  const ctx = cv.getContext('2d');
  plasterBase(ctx, W, H, seed, '#b69e7a');
  const valH = 126;
  drawValance(ctx, 0, 0, W, valH, seed + 1);
  drawBeadBand(ctx, 0, valH, W, 22, seed + 2);
  // 物理尺寸：上边 3.5m，下边 8m，斜高 3.6m
  const Wt = 3.5, Wb = 8.0, slopeLen = 3.6;
  const fieldTop = valH + 30;
  const fieldH = H - fieldTop;
  const rows = 12;
  const rowHpx = fieldH / rows;
  const iconPhys = .27;
  for (let row = 0; row < rows; row++) {
    const y = fieldTop + (row + .5) * rowHpx;
    const v = y / H; // 0 上 1 下
    const Wphys = Wt + (Wb - Wt) * v;
    const count = Math.max(4, Math.floor(Wphys / iconPhys));
    const iconWpx = iconPhys / Wphys * W;
    const iconHpx = iconPhys / slopeLen * H;
    const off = (row % 2) * .5;
    for (let col = 0; col < count; col++) {
      const u = (col + .5 + off) / count;
      const cx = u * W;
      const idx = ((col * 2 + row) % 4 + 4) % 4;
      ctx.save();
      ctx.translate(cx, y);
      const sx = iconWpx / (iconHpx * .9);
      ctx.scale(sx, 1);
      ctx.globalAlpha = .86 + .14 * ((col * 7 + row * 3) % 5) / 5;
      drawBuddhaMini(ctx, 0, 0, iconHpx, SCHEMES[idx], col + row);
      ctx.restore();
    }
  }
  // 两侧边线
  ctx.fillStyle = 'rgba(78,38,28,.55)';
  ctx.fillRect(0, 0, 14, H); ctx.fillRect(W - 14, 0, 14, H);
  age(ctx, W, H, seed + 3, .9);
  return cv;
}

// 小坐佛（供四披使用，避免循环 import）
function drawBuddhaMini(ctx, cx, cy, h, p, n) {
  const ink = 'rgba(48,35,27,.6)';
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.ellipse(0, -h * .01, h * .45, h * .49, 0, 0, TAU);
  ctx.fillStyle = p.halo; ctx.globalAlpha = .85; ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1, h * .02); ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.beginPath(); ctx.arc(0, -h * .34, h * .175, 0, TAU);
  ctx.fillStyle = p.head; ctx.fill(); ctx.strokeStyle = ink; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-h * .16, -h * .26);
  ctx.quadraticCurveTo(-h * .29, -h * .12, -h * .34, h * .28);
  ctx.lineTo(h * .34, h * .28);
  ctx.quadraticCurveTo(h * .29, -h * .12, h * .16, -h * .26);
  ctx.closePath();
  ctx.fillStyle = p.robe; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1, h * .018); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-h * .16, -h * .25);
  ctx.quadraticCurveTo(0, -h * .1, h * .16, -h * .25);
  ctx.lineTo(h * .1, -h * .12);
  ctx.quadraticCurveTo(0, -h * .04, -h * .1, -h * .12);
  ctx.closePath(); ctx.fillStyle = p.lining; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, h * .25, h * .36, h * .09, 0, 0, TAU);
  ctx.fillStyle = p.lining; ctx.fill(); ctx.strokeStyle = ink; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -h * .34, h * .1, 0, TAU);
  ctx.fillStyle = C.skin; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = Math.max(.8, h * .015); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -h * .44, h * .04, 0, TAU); ctx.fillStyle = C.skin; ctx.fill();
  // 低垂眼
  ctx.strokeStyle = 'rgba(52,38,28,.85)'; ctx.lineWidth = Math.max(.7, h * .04);
  ctx.beginPath(); ctx.arc(-h * .035, -h * .33, h * .035, .15 * Math.PI, .85 * Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.arc(h * .035, -h * .33, h * .035, .15 * Math.PI, .85 * Math.PI); ctx.stroke();
  ctx.restore();
}

// 藻井外框（方形环带，细密纹样）
function makeFrameTexture(seed) {
  const S = 1024;
  const cv = canvas(S, S);
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#b7a17c'; ctx.fillRect(0, 0, S, S);
  const bands = [
    [S, S * .945, '#5b2c22'],
    [S * .945, S * .905, '#d0bd97'],
    [S * .905, S * .855, '#843f2f'],
    [S * .855, S * .805, '#5d7a63'],
    [S * .805, S * .748, '#cdb994'],
    [S * .748, S * .695, '#8e4a35'],
    [S * .695, S * .655, '#c9a25a'],
    [S * .655, S * .615, '#5b2c22']
  ];
  for (const [o, i, col] of bands) {
    ctx.beginPath();
    ctx.rect(0, 0, S, S);
    ctx.rect((S - i) / 2, (S - i) / 2, i, i);
    ctx.fillStyle = col; ctx.fill('evenodd');
  }
  // 细金线
  for (const [o, i] of bands) {
    const inset = (S - i) / 2;
    ctx.strokeStyle = 'rgba(232,214,175,.42)'; ctx.lineWidth = 1.4;
    ctx.strokeRect(inset - .7, inset - .7, i + 1.4, i + 1.4);
  }
  // 每圈小联珠
  const dotBands = [[S * .945, S * .905], [S * .855, S * .805], [S * .748, S * .695]];
  for (const [o, i] of dotBands) {
    const inset = (S - i) / 2;
    const step = 25;
    const rad = (o - i) * .12;
    const edges = [
      [inset, inset, S - inset, inset], [inset, S - inset, S - inset, S - inset],
      [inset, inset, inset, S - inset], [S - inset, inset, S - inset, S - inset]
    ];
    edges.forEach(([x0, y0, x1, y1]) => {
      const len = Math.hypot(x1 - x0, y1 - y0);
      const n = Math.floor(len / step);
      for (let k = 0; k < n; k++) {
        const t = (k + .5) / n;
        ctx.beginPath();
        ctx.arc(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, rad, 0, TAU);
        ctx.fillStyle = k % 4 === 0 ? C.chalk : (k % 4 === 1 ? C.blue3 : (k % 4 === 2 ? C.red3 : C.green3));
        ctx.globalAlpha = .8; ctx.fill(); ctx.globalAlpha = 1;
      }
    });
  }
  // 红带上的细卷草线
  for (const [o, i] of [[S * .905, S * .855], [S * .748, S * .695]]) {
    const inset = (S - i) / 2;
    const amp = (o - i) * .26;
    const step = 34;
    const sides = [
      [inset, inset, S - inset, inset, 0], [inset, S - inset, S - inset, S - inset, 0],
      [inset, inset, inset, S - inset, 1], [S - inset, inset, S - inset, S - inset, 1]
    ];
    ctx.strokeStyle = 'rgba(210,218,178,.55)'; ctx.lineWidth = 1.6;
    for (const [x0, y0, x1, y1, vert] of sides) {
      const len = vert ? y1 - y0 : x1 - x0;
      const n = Math.max(2, Math.floor(Math.abs(len) / step));
      ctx.beginPath();
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t;
        const off = Math.sin(t * Math.PI * n * .9) * amp;
        if (k === 0) ctx.moveTo(px + (vert ? off : 0), py + (vert ? 0 : off));
        else ctx.lineTo(px + (vert ? off : 0), py + (vert ? 0 : off));
      }
      ctx.stroke();
      // 小叶片
      for (let k = 0; k < n; k++) {
        const t = (k + .5) / n;
        const px = x0 + (x1 - x0) * t + (vert ? amp * .8 : 0);
        const py = y0 + (y1 - y0) * t + (vert ? 0 : amp * .8);
        ctx.beginPath();
        ctx.ellipse(px, py, 4, 2, vert ? 0.5 : -0.5, 0, TAU);
        ctx.fillStyle = 'rgba(94,122,99,.85)'; ctx.fill();
      }
    }
  }
  // 四角宝相 + 四边中点云
  for (const [x, y] of [[S * .12, S * .12], [S * .88, S * .12], [S * .12, S * .88], [S * .88, S * .88]]) {
    drawBaoxiang(ctx, x, y, S * .028, seed + x, { outerRing: false });
  }
  for (let i = 0; i < 4; i++) {
    const x = i % 2 ? S * .5 : (i === 0 ? S * .095 : S * .905);
    const y = i % 2 ? (i === 1 ? S * .095 : S * .905) : S * .5;
    ctx.save(); ctx.translate(x, y); ctx.rotate(i * Math.PI / 2);
    drawCloud(ctx, 0, 0, 24, seed + i, { fill: i % 2 ? C.blue2 : C.green2, edge: 'rgba(238,226,198,.55)' });
    ctx.restore();
  }
  // 内边
  const inner = (S - S * .615) / 2;
  ctx.strokeStyle = 'rgba(44,28,20,.7)'; ctx.lineWidth = 5;
  ctx.strokeRect(inner, inner, S * .615, S * .615);
  ctx.strokeStyle = 'rgba(230,210,170,.5)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(inner + 4, inner + 4, S * .615 - 8, S * .615 - 8);
  age(ctx, S, S, seed + 4, .75);
  return cv;
}

// 方井顶部：大莲花
function makeLotusTexture(seed) {
  const S = 1024;
  const cv = canvas(S, S);
  const ctx = cv.getContext('2d');
  plasterBase(ctx, S, S, seed, '#cbb893');
  // 边饰
  ctx.strokeStyle = 'rgba(126,66,45,.8)'; ctx.lineWidth = 26;
  ctx.strokeRect(13, 13, S - 26, S - 26);
  ctx.strokeStyle = 'rgba(232,220,190,.6)'; ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, S - 56, S - 56);
  // 四角云
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2;
    drawCloud(ctx, S / 2 + Math.cos(a) * S * .36, S / 2 + Math.sin(a) * S * .36, S * .07, seed + i,
      { fill: i % 2 ? C.green2 : C.blue2, edge: 'rgba(240,230,204,.7)', flip: i % 2 === 1 });
  }
  // 大莲花
  drawBaoxiang(ctx, S / 2, S / 2, S * .29, seed + 5);
  // 外圈莲瓣光
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * TAU;
    ctx.beginPath();
    ctx.ellipse(S / 2 + Math.cos(a) * S * .40, S / 2 + Math.sin(a) * S * .40, S * .045, S * .022, a, 0, TAU);
    ctx.fillStyle = i % 3 ? 'rgba(142,74,53,.45)' : 'rgba(95,122,99,.45)';
    ctx.fill();
  }
  age(ctx, S, S, seed + 8, .75);
  return cv;
}

// 方井侧壁条带
function makeWellSideTexture(seed) {
  const W = 1024, H = 160;
  const cv = canvas(W, H);
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#7f4030'; ctx.fillRect(0, 0, W, H);
  drawBeadBand(ctx, 0, 10, W, 52, seed + 1);
  drawScrollVine(ctx, 0, 66, W, 60, seed + 2);
  ctx.fillStyle = 'rgba(232,220,190,.5)'; ctx.fillRect(0, 0, W, 5);
  age(ctx, W, H, seed + 3, .6);
  return cv;
}

// 地面
function makeFloorTexture(seed) {
  const S = 1024;
  const cv = canvas(S, S);
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#72604a'; ctx.fillRect(0, 0, S, S);
  const r = mulberry32(seed);
  const n = 4;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = i * S / n, y = j * S / n;
    ctx.fillStyle = ['#7a6750', '#6d5b47', '#82705a', '#6a5845'][(i + j * 3) % 4];
    ctx.fillRect(x + 3, y + 3, S / n - 6, S / n - 6);
    ctx.strokeStyle = 'rgba(40,30,22,.4)'; ctx.lineWidth = 2;
    ctx.strokeRect(x + 3, y + 3, S / n - 6, S / n - 6);
  }
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = r() < .5 ? `rgba(30,22,16,${.03 + r() * .08})` : `rgba(210,190,155,${.02 + r() * .06})`;
    const s = 1 + r() * 3;
    ctx.fillRect(r() * S, r() * S, s, s);
  }
  // 中央踩踏磨损
  const g = ctx.createLinearGradient(0, 0, 0, S);
  g.addColorStop(0, 'rgba(180,160,125,.12)');
  g.addColorStop(.5, 'rgba(180,160,125,.02)');
  g.addColorStop(1, 'rgba(180,160,125,.12)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  age(ctx, S, S, seed + 2, .4);
  return cv;
}

// 崖面：岩体 + 画出的窟口；返回 {map, glow, mouths}
function makeCliffTextures(seed) {
  const W = 4096, H = 1024;
  const cw = 200, ch = 46;
  const cv = canvas(W, H);
  const ctx = cv.getContext('2d');
  const r = mulberry32(seed);
  // 岩体基色与层理
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#4d3a2a');
  g.addColorStop(.42, '#5e4632');
  g.addColorStop(.72, '#4a3425');
  g.addColorStop(1, '#2c2017');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // 水平沙岩层
  for (let y = 0; y < H; y += 18 + r() * 36) {
    const hh = 6 + r() * 24;
    ctx.fillStyle = `rgba(${86 + r() * 44 | 0},${62 + r() * 30 | 0},${42 + r() * 20 | 0},${.13 + r() * .22})`;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= W; x += 70) ctx.lineTo(x, y + Math.sin(x * .01 + r() * 6) * 8);
    ctx.lineTo(W, y + hh);
    for (let x = W; x >= 0; x -= 70) ctx.lineTo(x, y + hh + Math.sin(x * .008 + r() * 6) * 8);
    ctx.closePath(); ctx.fill();
  }
  // 竖向冲沟
  for (let i = 0; i < 90; i++) {
    const x = r() * W;
    const grad = ctx.createLinearGradient(x, 0, x + 30, 0);
    grad.addColorStop(0, 'rgba(40,28,20,0)');
    grad.addColorStop(.5, `rgba(38,26,19,${.05 + r() * .12})`);
    grad.addColorStop(1, 'rgba(40,28,20,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - 15, 0, 40 + r() * 50, H);
  }
  // 岩块与裂隙
  for (let i = 0; i < 500; i++) {
    const x = r() * W, y = r() * H;
    ctx.strokeStyle = `rgba(42,30,22,${.08 + r() * .2})`;
    ctx.lineWidth = .6 + r() * 1.5;
    ctx.beginPath(); ctx.moveTo(x, y);
    let px = x, py = y;
    for (let k = 0; k < 4; k++) { px += (r() - .5) * 60; py += (r() - .5) * 40; ctx.lineTo(px, py); }
    ctx.stroke();
  }
  // 崖顶与地面
  ctx.fillStyle = 'rgba(52,38,27,.45)';
  ctx.fillRect(0, 0, W, 10);
  ctx.fillStyle = 'rgba(50,35,24,.5)';
  ctx.fillRect(0, H - 34, W, 34);

  // ——— 窟口布局 ———
  const mouths = [];
  const rowY = [4.2, 8.8, 13.4, 18.0, 22.8, 27.6];
  const nRows = rowY.length;
  let idx = 0;
  for (let row = 0; row < nRows; row++) {
    const n = 10 + (row % 3) * 2;
    for (let i = 0; i < n; i++) {
      let x = -95 + (i + .5) * (190 / n) + (r() - .5) * 5;
      if (row < 2 && Math.abs(x) < 5) x += 9;
      if (x > 15 && x < 31) x -= 10;
      if (x < -15 && x > -31 && Math.abs(rowY[row] - 18) < 6) x += 8;
      const w = 1.2 + r() * 1.9;
      const hh = 1.9 + r() * 1.5;
      const y0 = rowY[row] - hh * .5 + (r() - .5) * 1.6;
      if (y0 + hh > 44) continue;
      mouths.push({ x, y: y0, w, h: hh, row, order: 0, seed: (r() * 1e6) | 0 });
    }
  }
  // 大窟
  for (const m of [[-12, 10, 4.2, 5.2], [-46, 16, 5.0, 5.6], [42, 21, 4.6, 5.0], [-70, 24, 4.0, 4.4]]) {
    mouths.push({ x: m[0], y: m[1], w: m[2], h: m[3], row: -1, order: 0, seed: (r() * 1e6) | 0 });
  }
  // 亮起次序
  mouths.sort((a, b) => (a.x * .9 + a.y * .5) - (b.x * .9 + b.y * .5));
  mouths.forEach((m, i) => m.order = .08 + .84 * i / (mouths.length - 1));

  const w2px = x => (x + cw / 2) / cw * W;
  const y2px = y => (ch - y) / ch * H; // y 为距地高度，canvas 顶部为崖顶
  const sPx = W / cw;

  const drawMouth = (c, m, glow) => {
    const px = w2px(m.x), py = y2px(m.y + m.h); // 左上
    const pw = m.w * sPx, ph = m.h * (H / ch);
    const rr = mulberry32(m.seed);
    c.save();
    // 洞口形状：拱形
    const archH = Math.min(pw * .5, ph * .55);
    const bodyH = ph - archH;
    c.beginPath();
    c.moveTo(px, py + ph);
    c.lineTo(px, py + archH);
    c.arc(px + pw / 2, py + archH, pw / 2, Math.PI, TAU);
    c.lineTo(px + pw, py + ph);
    c.closePath();
    if (glow) {
      c.fillStyle = `rgba(255,${Math.round(m.order * 255)},0,1)`;
      c.fill();
      // 外围柔光
      const gg = c.createRadialGradient(px + pw / 2, py + ph * .55, 0, px + pw / 2, py + ph * .55, pw * .95);
      gg.addColorStop(0, `rgba(180,${Math.round(m.order * 255)},0,.30)`);
      gg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gg;
      c.beginPath(); c.arc(px + pw / 2, py + ph * .55, pw * .95, 0, TAU); c.fill();
    } else {
      // 洞口暗部
      c.fillStyle = '#221611'; c.fill();
      const inner = c.createLinearGradient(px, py, px, py + ph);
      inner.addColorStop(0, 'rgba(54,32,20,.55)');
      inner.addColorStop(.55, 'rgba(30,18,12,.4)');
      inner.addColorStop(1, 'rgba(14,9,7,.15)');
      c.fillStyle = inner; c.fill();
      // 内壁微光
      const gg = c.createLinearGradient(px, py, px, py + ph);
      gg.addColorStop(0, 'rgba(90,62,40,.18)');
      gg.addColorStop(1, 'rgba(20,14,11,0)');
      c.fillStyle = gg; c.fill();
      // 泥皮边缘
      c.strokeStyle = 'rgba(190,168,130,.55)'; c.lineWidth = Math.max(1, pw * .06); c.stroke();
      c.strokeStyle = 'rgba(60,42,28,.7)'; c.lineWidth = Math.max(.8, pw * .03); c.stroke();
      // 门楣/木构件
      const beam = rr() < .65;
      if (beam) {
        c.fillStyle = 'rgba(58,38,24,.75)';
        c.fillRect(px + pw * .1, py + ph * .52, pw * .8, Math.max(1.2, ph * .035));
        c.fillRect(px + pw * .08, py + ph * .86, pw * .84, Math.max(1.2, ph * .03));
        c.fillRect(px + pw * .2, py + ph * .52, Math.max(1, pw * .03), ph * .34);
        c.fillRect(px + pw * .77, py + ph * .52, Math.max(1, pw * .03), ph * .34);
      }
      // 小窗灯
      if (rr() < .35) {
        c.fillStyle = 'rgba(255,174,90,.30)';
        c.fillRect(px + pw * .36, py + ph * .62, pw * .28, ph * .12);
      }
      // 崖面小梯
      if (rr() < .25) {
        c.strokeStyle = 'rgba(44,29,19,.8)'; c.lineWidth = Math.max(1, pw * .035);
        const lx = px + pw + pw * .12;
        c.beginPath(); c.moveTo(lx, py + ph); c.lineTo(lx + pw * .05, py + ph * .75); c.stroke();
        for (let k = 0; k < 5; k++) {
          c.beginPath();
          c.moveTo(lx - pw * .03, py + ph - k * ph * .045);
          c.lineTo(lx + pw * .07, py + ph - k * ph * .045);
          c.stroke();
        }
      }
    }
    c.restore();
  };

  for (const m of mouths) drawMouth(ctx, m, false);
  // 洞口周围泥皮斑驳
  for (let i = 0; i < 900; i++) {
    const x = r() * W, y = r() * H;
    ctx.fillStyle = r() < .5 ? `rgba(190,170,135,${.03 + r() * .06})` : `rgba(30,22,16,${.03 + r() * .08})`;
    ctx.beginPath(); ctx.ellipse(x, y, 2 + r() * 18, 1 + r() * 9, r() * TAU, 0, TAU); ctx.fill();
  }
  // 主入口周围的门脸（真实门洞由几何挖出）
  const doorX = w2px(0), doorW = 1.8 * sPx, doorH = 2.7 * (H / ch);
  ctx.save();
  ctx.strokeStyle = 'rgba(198,174,132,.55)'; ctx.lineWidth = 10;
  ctx.strokeRect(doorX - doorW * .5 - 26, H - doorH - 30, doorW + 52, doorH + 40);
  ctx.restore();
  // 挖空真实门洞（做旧之后再挖，避免做旧层糊住）
  age(ctx, W, H, seed + 5, 0);
  ctx.clearRect(doorX - doorW / 2, H - doorH, doorW, doorH);

  // 发光图
  const GW = 2048, GH = 512;
  const gcv = canvas(GW, GH);
  const gctx = gcv.getContext('2d');
  gctx.fillStyle = '#000'; gctx.fillRect(0, 0, GW, GH);
  const gScale = GW / cw;
  const drawGlow = (m) => {
    const px = (m.x + cw / 2) / cw * GW;
    const py = (ch - m.y - m.h) / ch * GH;
    const pw = m.w * gScale, ph = m.h * (GH / ch);
    const archH = Math.min(pw * .5, ph * .55);
    gctx.save();
    gctx.beginPath();
    gctx.moveTo(px, py + ph);
    gctx.lineTo(px, py + archH);
    gctx.arc(px + pw / 2, py + archH, pw / 2, Math.PI, TAU);
    gctx.lineTo(px + pw, py + ph);
    gctx.closePath();
    gctx.fillStyle = `rgba(255,${Math.round(m.order * 255)},0,1)`;
    gctx.fill();
    // 柔光
    const cx = px + pw / 2, cy = py + ph * .52;
    const gg = gctx.createRadialGradient(cx, cy, 0, cx, cy, pw * 1.15);
    gg.addColorStop(0, `rgba(150,${Math.round(m.order * 255)},0,.38)`);
    gg.addColorStop(.55, `rgba(60,${Math.round(m.order * 255)},0,.16)`);
    gg.addColorStop(1, 'rgba(0,0,0,0)');
    gctx.fillStyle = gg;
    gctx.beginPath(); gctx.arc(cx, cy, pw * 1.15, 0, TAU); gctx.fill();
    gctx.restore();
  };
  for (const m of mouths) drawGlow(m);
  // 主入口的暖光
  {
    const px = GW / 2, py = GH - 2.7 * (GH / ch), pw = 1.8 * gScale, ph = 2.7 * (GH / ch);
    const gg = gctx.createRadialGradient(px, py + ph * .55, 0, px, py + ph * .55, pw * 1.5);
    gg.addColorStop(0, 'rgba(200,120,0,.55)');
    gg.addColorStop(1, 'rgba(0,0,0,0)');
    gctx.fillStyle = gg;
    gctx.fillRect(px - pw * 1.5, py - pw * .8, pw * 3, ph + pw * 1.6);
  }

  const bcv = canvas(2048, 512);
  const bctx = bcv.getContext('2d');
  bctx.filter = 'grayscale(1) contrast(1.5) brightness(1.02)';
  bctx.drawImage(cv, 0, 0, 2048, 512);
  bctx.filter = 'none';
  return { map: mkTex(cv), glow: mkTex(gcv, false), bump: mkTex(bcv, false), mouths, canvas: cv, glowCanvas: gcv };
}

// 沙丘/沙地
function makeSandTexture(seed) {
  const S = 512;
  const cv = canvas(S, S);
  const ctx = cv.getContext('2d');
  const r = mulberry32(seed);
  ctx.fillStyle = '#7a5f42'; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 5000; i++) {
    ctx.fillStyle = r() < .5 ? `rgba(40,28,18,${.02 + r() * .05})` : `rgba(210,185,145,${.02 + r() * .06})`;
    ctx.fillRect(r() * S, r() * S, 1 + r() * 2, 1);
  }
  for (let i = 0; i < 40; i++) {
    ctx.strokeStyle = `rgba(50,36,24,${.03 + r() * .05})`;
    ctx.beginPath();
    const y = r() * S;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(S * .3, y + 30, S * .7, y - 30, S, y);
    ctx.stroke();
  }
  return cv;
}

export function buildTextures() {
  const T = {};
  T.wallSouth = mkTex(makeWallTexture(101, { teaching: true }));
  T.wallNorth = mkTex(makeWallTexture(211, { teaching: true }));
  T.wallEast = mkTex(makeEastWallTexture(307));
  T.wallWest = mkTex(makeWestWallTexture(401));
  T.nicheBack = mkTex(makeNicheBackTexture(503));
  T.corridor = mkTex(makeCorridorTexture(607));
  T.slopes = [0, 1, 2, 3].map(i => mkTex(makeSlopeTexture(701 + i * 13)));
  T.frame = mkTex(makeFrameTexture(809));
  T.lotus = mkTex(makeLotusTexture(907));
  T.wellSide = mkTex(makeWellSideTexture(1009));
  T.floor = mkTex(makeFloorTexture(1103));
  T.floor.wrapS = T.floor.wrapT = THREE.RepeatWrapping;
  T.floor.repeat.set(3, 3);
  T.cliff = makeCliffTextures(1201);
  T.sand = mkTex(makeSandTexture(1301));
  T.sand.wrapS = T.sand.wrapT = THREE.RepeatWrapping;
  return T;
}

export { makeWallTexture, makeSlopeTexture, makeCliffTextures, makeFloorTexture };
