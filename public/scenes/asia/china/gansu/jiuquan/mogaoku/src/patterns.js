// 敦煌纹样：千佛、卷草、联珠、菱格、垂幔、宝相莲、祥云、火焰、壸门、说法图、飞天、供养人
import { C, mulberry32, rand, TAU, clamp, lerp, blobPath, outline } from './util.js';

export const SCHEMES = [
  { halo: C.green, head: C.chalk, robe: C.red, lining: C.blue, seat: C.blueDark },
  { halo: C.blue, head: C.red2, robe: C.chalk, lining: C.green, seat: C.greenDark },
  { halo: C.red, head: C.green, robe: C.blue, lining: C.chalk, seat: C.redDark },
  { halo: C.chalk, head: C.blue, robe: C.green, lining: C.red, seat: C.blueDark }
];

function downcastFace(ctx, cx, cy, s, ink = 'rgba(52,38,28,.85)') {
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(.8, s * .045);
  ctx.beginPath();
  ctx.arc(cx - s * .12, cy, s * .11, .15 * Math.PI, .85 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + s * .12, cy, s * .11, .15 * Math.PI, .85 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy - s * .02);
  ctx.lineTo(cx + s * .015, cy + s * .11);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - s * .07, cy + s * .24);
  ctx.quadraticCurveTo(cx, cy + s * .29, cx + s * .07, cy + s * .24);
  ctx.stroke();
  ctx.restore();
}

// 单尊小坐佛
export function drawBuddha(ctx, cx, cy, h, p, opt = {}) {
  const ink = 'rgba(48,35,27,.62)';
  const detail = opt.detail !== false;
  // 身光
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy - h * .01, h * .455, h * .49, 0, 0, TAU);
  ctx.fillStyle = p.halo;
  ctx.globalAlpha = .88; ctx.fill(); ctx.globalAlpha = 1;
  ctx.lineWidth = Math.max(1, h * .022); ctx.strokeStyle = ink; ctx.stroke();
  // 头光
  ctx.beginPath();
  ctx.arc(cx, cy - h * .355, h * .185, 0, TAU);
  ctx.fillStyle = p.head; ctx.fill();
  ctx.lineWidth = Math.max(1, h * .018); ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy - h * .355, h * .135, 0, TAU);
  ctx.strokeStyle = 'rgba(240,228,200,.55)'; ctx.lineWidth = Math.max(1, h * .012); ctx.stroke();
  // 袈裟躯干
  ctx.beginPath();
  ctx.moveTo(cx - h * .16, cy - h * .28);
  ctx.quadraticCurveTo(cx - h * .28, cy - h * .20, cx - h * .30, cy + h * .06);
  ctx.quadraticCurveTo(cx - h * .33, cy + h * .22, cx - h * .38, cy + h * .30);
  ctx.lineTo(cx + h * .38, cy + h * .30);
  ctx.quadraticCurveTo(cx + h * .33, cy + h * .22, cx + h * .30, cy + h * .06);
  ctx.quadraticCurveTo(cx + h * .28, cy - h * .20, cx + h * .16, cy - h * .28);
  ctx.closePath();
  ctx.fillStyle = p.robe; ctx.fill();
  ctx.lineWidth = Math.max(1, h * .02); ctx.strokeStyle = ink; ctx.stroke();
  // 衬里 / 衣领
  ctx.beginPath();
  ctx.moveTo(cx - h * .17, cy - h * .27);
  ctx.quadraticCurveTo(cx - h * .04, cy - h * .15, cx, cy - h * .20);
  ctx.quadraticCurveTo(cx + h * .04, cy - h * .15, cx + h * .17, cy - h * .27);
  ctx.lineTo(cx + h * .12, cy - h * .14);
  ctx.quadraticCurveTo(cx + h * .02, cy - h * .06, cx - h * .12, cy - h * .14);
  ctx.closePath();
  ctx.fillStyle = p.lining; ctx.fill();
  ctx.lineWidth = Math.max(.8, h * .015); ctx.strokeStyle = ink; ctx.stroke();
  // 下摆 / 双膝
  ctx.beginPath();
  ctx.moveTo(cx - h * .38, cy + h * .30);
  ctx.quadraticCurveTo(cx - h * .20, cy + h * .22, cx - h * .04, cy + h * .27);
  ctx.quadraticCurveTo(cx + h * .20, cy + h * .22, cx + h * .38, cy + h * .30);
  ctx.quadraticCurveTo(cx, cy + h * .40, cx - h * .38, cy + h * .30);
  ctx.closePath();
  ctx.fillStyle = p.lining; ctx.fill();
  ctx.strokeStyle = ink; ctx.stroke();
  // 手
  if (detail) {
    ctx.fillStyle = C.skin;
    ctx.beginPath(); ctx.arc(cx - h * .10, cy + h * .05, h * .05, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + h * .10, cy + h * .05, h * .05, 0, TAU); ctx.fill();
  }
  // 头
  ctx.beginPath(); ctx.arc(cx, cy - h * .355, h * .105, 0, TAU);
  ctx.fillStyle = C.skin; ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = Math.max(.8, h * .016); ctx.stroke();
  // 肉髻
  ctx.beginPath(); ctx.arc(cx, cy - h * .455, h * .045, 0, TAU);
  ctx.fillStyle = C.skin; ctx.fill(); ctx.stroke();
  // 耳
  ctx.beginPath(); ctx.ellipse(cx - h * .105, cy - h * .35, h * .028, h * .05, 0, 0, TAU); ctx.fillStyle = C.skin2; ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx + h * .105, cy - h * .35, h * .028, h * .05, 0, 0, TAU); ctx.fill();
  if (detail) downcastFace(ctx, cx, cy - h * .345, h);
  // 莲座
  const ly = cy + h * .36;
  ctx.fillStyle = p.seat;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.ellipse(cx + i * h * .13, ly, h * .11, h * .055, 0, Math.PI, TAU);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(236,224,196,.55)';
  ctx.fillRect(cx - h * .35, ly + h * .01, h * .7, h * .018);
  ctx.restore();
}

// 千佛阵列：cell 像素；每行错半格，颜色按行错位排出斜色带
export function thousandBuddhaField(ctx, x, y, w, h, seed = 1, cell = 70, opts = {}) {
  const r = mulberry32(seed);
  const rowH = cell * .96;
  const rows = Math.ceil(h / rowH) + 1;
  const cols = Math.ceil(w / cell) + 2;
  const shift = opts.shift !== undefined ? opts.shift : 1;
  for (let row = 0; row < rows; row++) {
    const off = (row % 2) * cell * .5;
    for (let col = 0; col < cols; col++) {
      const cx = x + col * cell - cell * .25 + off;
      const cy = y + row * rowH + rowH * .52;
      if (cx < x - cell || cx > x + w + cell) continue;
      const idx = ((col * shift + row) % 4 + 4) % 4;
      const p = SCHEMES[idx];
      const fade = .82 + .18 * r();
      ctx.save();
      ctx.globalAlpha = fade;
      drawBuddha(ctx, cx, Math.min(cy, y + h - rowH * .35), rowH * .9, p, { detail: cell > 34 });
      ctx.restore();
      // 佛之间的散花点
      if (r() < .5) {
        ctx.fillStyle = ['rgba(224,212,182,.5)', 'rgba(160,90,60,.4)', 'rgba(90,120,105,.4)'][Math.floor(r() * 3)];
        ctx.beginPath(); ctx.arc(cx + cell * .5, cy - rowH * .36, 1.7, 0, TAU); ctx.fill();
      }
    }
  }
}

// 卷草纹带
export function drawScrollVine(ctx, x, y, w, h, seed = 2) {
  const r = mulberry32(seed);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = '#7c3e2d';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(40,28,20,.18)';
  ctx.fillRect(x, y, w, h * .12);
  // 上下白边
  ctx.strokeStyle = 'rgba(228,215,186,.72)';
  ctx.lineWidth = Math.max(1.5, h * .035);
  ctx.beginPath(); ctx.moveTo(x, y + h * .06); ctx.lineTo(x + w, y + h * .06); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y + h * .94); ctx.lineTo(x + w, y + h * .94); ctx.stroke();
  const mid = y + h * .5;
  const unit = w / 4.2;
  for (let u = 0; u < 4; u++) {
    const bx = x + u * unit - unit * .2;
    // 主藤：一上一下两条 S 形
    for (let k = 0; k < 2; k++) {
      const ph = k * Math.PI;
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const t = i / 40;
        const px = bx + t * unit;
        const py = mid + Math.sin(t * TAU + ph) * h * .30;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = 'rgba(128,158,120,.95)'; ctx.lineWidth = Math.max(2, h * .045); ctx.lineCap = 'round'; ctx.stroke();
      ctx.strokeStyle = 'rgba(200,214,176,.45)'; ctx.lineWidth = Math.max(.8, h * .014); ctx.stroke();
    }
    // 叶片
    for (let i = 0; i < 5; i++) {
      const t = (i + .35) / 5;
      const px = bx + t * unit;
      const py = mid + Math.sin(t * TAU) * h * .30;
      const up = i % 2 ? 1 : -1;
      const s = h * (0.22 + r() * .08);
      ctx.save(); ctx.translate(px, py); ctx.rotate(up * (Math.PI * .5 + (r() - .5) * .6));
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(s * .5, -s * .55, s * 1.1, -s * .3, s * 1.4, 0);
      ctx.bezierCurveTo(s * 1.0, s * .35, s * .4, s * .45, 0, 0);
      ctx.fillStyle = i % 3 === 0 ? C.green2 : C.green;
      ctx.fill();
      ctx.strokeStyle = 'rgba(46,62,46,.55)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * 1.2, 0);
      ctx.strokeStyle = 'rgba(228,236,206,.45)'; ctx.stroke();
      ctx.restore();
    }
    // 花
    const fx = bx + unit * .52, fy = mid + Math.sin(.52 * TAU) * h * .30;
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU;
      ctx.save(); ctx.translate(fx, fy); ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(0, h * .055, h * .045, h * .075, 0, 0, TAU);
      ctx.fillStyle = i % 2 ? C.red3 : C.chalk;
      ctx.fill();
      ctx.strokeStyle = 'rgba(60,40,30,.55)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(fx, fy, h * .04, 0, TAU); ctx.fillStyle = C.blue; ctx.fill();
    ctx.beginPath(); ctx.arc(fx, fy, h * .018, 0, TAU); ctx.fillStyle = C.gold; ctx.fill();
  }
  ctx.restore();
}

// 联珠纹带
export function drawBeadBand(ctx, x, y, w, h, seed = 3, beads = null) {
  const r = mulberry32(seed);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = '#7f4030'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(230,218,190,.7)'; ctx.lineWidth = Math.max(1.2, h * .05);
  ctx.beginPath(); ctx.moveTo(x, y + h * .08); ctx.lineTo(x + w, y + h * .08); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y + h * .92); ctx.lineTo(x + w, y + h * .92); ctx.stroke();
  const n = beads || Math.max(6, Math.round(w / (h * 1.05)));
  const rad = Math.min(h * .32, w / n * .36);
  for (let i = 0; i < n; i++) {
    const cx = x + (i + .5) * w / n;
    const cy = y + h * .5;
    const col = [C.chalk, C.blue2, C.green2, C.red3][i % 4];
    ctx.beginPath(); ctx.arc(cx, cy, rad, 0, TAU); ctx.fillStyle = col; ctx.fill();
    ctx.strokeStyle = 'rgba(50,36,26,.65)'; ctx.lineWidth = Math.max(1, h * .035); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx - rad * .28, cy - rad * .28, rad * .28, 0, TAU);
    ctx.fillStyle = 'rgba(244,235,210,.55)'; ctx.fill();
    if (r() < .4) {
      ctx.beginPath(); ctx.arc(cx, cy, rad * .42, 0, TAU);
      ctx.fillStyle = [C.red, C.greenDark, C.blueDark][i % 3]; ctx.fill();
    }
  }
  ctx.restore();
}

// 菱格纹带
export function drawLozengeBand(ctx, x, y, w, h, seed = 4) {
  const r = mulberry32(seed);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = C.chalk2; ctx.fillRect(x, y, w, h);
  const cell = h * .95;
  const cols = Math.ceil(w / cell) + 1;
  for (let i = 0; i < cols; i++) {
    const cx = x + i * cell;
    // 菱形
    ctx.beginPath();
    ctx.moveTo(cx, y + h * .5); ctx.lineTo(cx + cell * .5, y + h * .06);
    ctx.lineTo(cx + cell, y + h * .5); ctx.lineTo(cx + cell * .5, y + h * .94);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? 'rgba(106,55,40,.55)' : 'rgba(73,94,84,.4)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(74,52,36,.55)'; ctx.lineWidth = 1.2; ctx.stroke();
    // 花心
    const fx = cx + cell * .5, fy = y + h * .5;
    for (let k = 0; k < 4; k++) {
      const a = k / 4 * TAU + Math.PI / 4;
      ctx.beginPath();
      ctx.ellipse(fx + Math.cos(a) * cell * .13, fy + Math.sin(a) * cell * .13, cell * .1, cell * .055, a, 0, TAU);
      ctx.fillStyle = k % 2 ? C.chalk : C.red3; ctx.fill();
    }
    ctx.beginPath(); ctx.arc(fx, fy, cell * .055, 0, TAU);
    ctx.fillStyle = C.blue; ctx.fill();
  }
  // 上下细线
  ctx.strokeStyle = 'rgba(70,48,32,.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y + 1); ctx.lineTo(x + w, y + 1); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y + h - 1); ctx.lineTo(x + w, y + h - 1); ctx.stroke();
  ctx.restore();
}

// 垂幔：尖角三角幔 + 璎珞 + 铃
export function drawValance(ctx, x, y, w, h, seed = 5) {
  const r = mulberry32(seed);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = 'rgba(58,34,25,.72)'; ctx.fillRect(x, y, w, h);
  // 顶部横带：窄联珠
  ctx.fillStyle = '#6d3326'; ctx.fillRect(x, y, w, h * .2);
  ctx.strokeStyle = 'rgba(226,214,184,.55)'; ctx.lineWidth = Math.max(1, h * .014);
  ctx.beginPath(); ctx.moveTo(x, y + h * .2); ctx.lineTo(x + w, y + h * .2); ctx.stroke();
  const beadN = Math.max(8, Math.round(w / (h * .28)));
  for (let i = 0; i < beadN; i++) {
    ctx.beginPath();
    ctx.arc(x + (i + .5) * w / beadN, y + h * .1, h * .023, 0, TAU);
    ctx.fillStyle = i % 2 ? C.chalk : C.blue2; ctx.fill();
  }
  const n = Math.max(6, Math.round(w / (h * .37)));
  const uw = w / n;
  const cols = [C.red, C.green, C.blue, C.red2, C.green2, C.blue2];
  for (let i = 0; i < n; i++) {
    const x0 = x + i * uw;
    const col = cols[i % cols.length];
    const tipY = y + h * .84;
    const topY = y + h * .19;
    // 尖角三角幔，两侧微内凹
    ctx.beginPath();
    ctx.moveTo(x0 + uw * .02, topY);
    ctx.quadraticCurveTo(x0 + uw * .28, topY + h * .30, x0 + uw * .5, tipY);
    ctx.quadraticCurveTo(x0 + uw * .72, topY + h * .30, x0 + uw * .98, topY);
    ctx.closePath();
    ctx.fillStyle = col; ctx.fill();
    ctx.strokeStyle = 'rgba(44,30,23,.6)'; ctx.lineWidth = 1.4; ctx.stroke();
    // 内浅色边
    ctx.beginPath();
    ctx.moveTo(x0 + uw * .12, topY + h * .025);
    ctx.quadraticCurveTo(x0 + uw * .32, topY + h * .28, x0 + uw * .5, tipY - h * .05);
    ctx.quadraticCurveTo(x0 + uw * .68, topY + h * .28, x0 + uw * .88, topY + h * .025);
    ctx.strokeStyle = 'rgba(236,224,194,.62)'; ctx.lineWidth = Math.max(1.4, h * .024); ctx.stroke();
    // 幔心花
    ctx.save();
    ctx.translate(x0 + uw * .5, y + h * .40);
    for (let k = 0; k < 5; k++) {
      ctx.rotate(TAU / 5);
      ctx.beginPath();
      ctx.ellipse(0, -h * .045, h * .022, h * .048, 0, 0, TAU);
      ctx.fillStyle = 'rgba(232,218,188,.85)'; ctx.fill();
    }
    ctx.beginPath(); ctx.arc(0, 0, h * .018, 0, TAU); ctx.fillStyle = C.gold; ctx.fill();
    ctx.restore();
    // 璎珞与铃
    const sx = x0 + uw * .5;
    ctx.strokeStyle = 'rgba(226,212,180,.7)'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(sx, tipY - h * .02); ctx.lineTo(sx, y + h * .955); ctx.stroke();
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.arc(sx, tipY + h * (.03 + k * .025), h * .010 + 1.2, 0, TAU);
      ctx.fillStyle = k % 2 ? C.chalk : C.blue3; ctx.fill();
    }
    // 铜铃
    ctx.fillStyle = '#c49a4f';
    ctx.beginPath();
    ctx.moveTo(sx - h * .042, y + h * .955);
    ctx.quadraticCurveTo(sx, y + h * .998, sx + h * .042, y + h * .955);
    ctx.quadraticCurveTo(sx, y + h * .977, sx - h * .042, y + h * .955);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,40,25,.6)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = C.ink2;
    ctx.beginPath(); ctx.arc(sx, y + h * .985, h * .009, 0, TAU); ctx.fill();
    // 铃舌
    ctx.strokeStyle = 'rgba(80,55,32,.8)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(sx, y + h * .98); ctx.lineTo(sx, y + h * 1.0); ctx.stroke();
  }
  ctx.restore();
}

// 宝相花
export function drawBaoxiang(ctx, cx, cy, R, seed = 6, opt = {}) {
  const r = mulberry32(seed);
  ctx.save();
  const layers = [
    { n: 16, r0: R * .38, r1: R, w: .34, col: C.green, edge: C.greenDark, a: 0 },
    { n: 8, r0: R * .30, r1: R * .78, w: .46, col: C.red, edge: C.redDark, a: .2 },
    { n: 8, r0: R * .18, r1: R * .55, w: .42, col: C.blue, edge: C.blueDark, a: .55 },
    { n: 8, r0: R * .06, r1: R * .34, w: .5, col: C.chalk, edge: C.chalkDark, a: .25 }
  ];
  for (const L of layers) {
    for (let i = 0; i < L.n; i++) {
      const a = i / L.n * TAU + L.a;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(L.r0, 0);
      ctx.bezierCurveTo(L.r1 * .5, -R * L.w * .5, L.r1 * .92, -R * L.w * .38, L.r1, 0);
      ctx.bezierCurveTo(L.r1 * .92, R * L.w * .38, L.r1 * .5, R * L.w * .5, L.r0, 0);
      ctx.closePath();
      ctx.fillStyle = L.col; ctx.fill();
      ctx.strokeStyle = 'rgba(52,38,28,.6)'; ctx.lineWidth = Math.max(1, R * .01); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(L.r0 + R * .04, 0);
      ctx.quadraticCurveTo(L.r1 * .55, -R * L.w * .18, L.r1 * .82, 0);
      ctx.strokeStyle = 'rgba(238,228,202,.4)'; ctx.lineWidth = Math.max(.8, R * .008); ctx.stroke();
      ctx.restore();
    }
  }
  // 中心莲蓬
  ctx.beginPath(); ctx.arc(cx, cy, R * .17, 0, TAU); ctx.fillStyle = C.gold; ctx.fill();
  ctx.strokeStyle = 'rgba(60,42,28,.6)'; ctx.lineWidth = Math.max(1, R * .012); ctx.stroke();
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * TAU + r() * .2;
    const rad = R * (.03 + r() * .10);
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, R * .018, 0, TAU);
    ctx.fillStyle = 'rgba(72,50,32,.75)'; ctx.fill();
  }
  if (opt.outerRing !== false) {
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.02, 0, TAU);
    ctx.strokeStyle = 'rgba(236,223,193,.65)'; ctx.lineWidth = Math.max(2, R * .022); ctx.stroke();
  }
  ctx.restore();
}

// 祥云
export function drawCloud(ctx, cx, cy, s, seed = 7, opt = {}) {
  const r = mulberry32(seed);
  const fill = opt.fill || C.blue2;
  const edge = opt.edge || C.chalk;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(opt.flip ? -1 : 1, 1);
  ctx.beginPath();
  ctx.moveTo(-s * 1.1, s * .18);
  ctx.bezierCurveTo(-s * 1.15, -s * .2, -s * .7, -s * .35, -s * .52, -s * .1);
  ctx.bezierCurveTo(-s * .58, -s * .62, -s * .08, -s * .72, s * .05, -s * .35);
  ctx.bezierCurveTo(s * .26, -s * .78, s * .82, -s * .5, s * .68, -s * .12);
  ctx.bezierCurveTo(s * 1.12, -s * .18, s * 1.22, s * .3, s * .82, s * .34);
  ctx.bezierCurveTo(s * .55, s * .52, -s * .8, s * .5, -s * 1.1, s * .18);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = edge; ctx.lineWidth = Math.max(1.3, s * .045); ctx.stroke();
  // 卷云纹
  ctx.strokeStyle = 'rgba(242,232,206,.78)';
  ctx.lineWidth = Math.max(1.2, s * .04);
  ctx.beginPath();
  ctx.arc(-s * .42, -s * .04, s * .22, .3 * Math.PI, 2.1 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(s * .28, -s * .03, s * .17, .2 * Math.PI, 2.15 * Math.PI);
  ctx.stroke();
  // 小尾
  ctx.beginPath();
  ctx.moveTo(-s * .9, s * .3);
  ctx.quadraticCurveTo(-s * 1.3, s * .45, -s * 1.5, s * .2);
  ctx.strokeStyle = fill; ctx.lineWidth = Math.max(2, s * .08); ctx.stroke();
  ctx.restore();
}

// 火焰纹（龛楣：厚重的火焰色带）
export function drawFlameArch(ctx, cx, cy, rx, ry, band, seed = 8) {
  const r = mulberry32(seed);
  ctx.save();
  const N = 26;
  const arcPts = (rad, a0, a1, n) => {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const a = a0 + (a1 - a0) * i / n;
      pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
    }
    return pts;
  };
  // 底层厚色带（红 → 赭）
  const annulus = (r0, r1, color, lw=2) => {
    ctx.beginPath();
    let pts = arcPts(r0, Math.PI, TAU, N);
    pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
    pts = arcPts(r1, TAU, Math.PI, N);
    pts.forEach(p => ctx.lineTo(p[0], p[1]));
    ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = 'rgba(48,30,21,.65)'; ctx.lineWidth = lw; ctx.stroke();
  };
  annulus(rx, rx + band * 1.05, '#7c3829', 2.4);
  annulus(rx + band * .28, rx + band * .70, '#a95438', 1.4);
  // 外缘火焰：宽厚焰舌，交叠
  const nF = 22;
  for (let i = 0; i < nF; i++) {
    const a = Math.PI + (i + .5) / nF * Math.PI;
    const spread = Math.PI / nF * 1.0;
    const b0 = rx + band * .55;
    const b1 = rx + band * (1.85 + .55 * Math.abs(Math.sin(i * 2.1 + .6)));
    const ca = Math.cos(a), sa = Math.sin(a);
    const p1 = [cx + Math.cos(a - spread) * b0, cy + Math.sin(a - spread) * b0];
    const p2 = [cx + Math.cos(a + spread) * b0, cy + Math.sin(a + spread) * b0];
    const tip = [cx + Math.cos(a) * b1, cy + Math.sin(a) * b1];
    const midR = rx + band * 1.15;
    const m1 = [cx + Math.cos(a - spread * .55) * midR, cy + Math.sin(a - spread * .55) * midR];
    const m2 = [cx + Math.cos(a + spread * .55) * midR, cy + Math.sin(a + spread * .55) * midR];
    ctx.beginPath();
    ctx.moveTo(p1[0], p1[1]);
    ctx.quadraticCurveTo(m1[0] - sa * band * .3, m1[1] + ca * band * .3, tip[0], tip[1]);
    ctx.quadraticCurveTo(m2[0] + sa * band * .3, m2[1] - ca * band * .3, p2[0], p2[1]);
    ctx.quadraticCurveTo(cx + ca * (rx + band * .9), cy + sa * (rx + band * .9), p1[0], p1[1]);
    ctx.closePath();
    const tones = ['#b25e3f', '#c97950', '#6f8a68', '#54737d', '#e4d8bb', '#9a4632'];
    ctx.fillStyle = tones[i % tones.length]; ctx.fill();
    ctx.strokeStyle = 'rgba(46,28,20,.72)'; ctx.lineWidth = 1.5; ctx.stroke();
    // 内焰高光
    ctx.beginPath();
    ctx.moveTo((p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2);
    ctx.quadraticCurveTo((tip[0] + p1[0]) / 2, (tip[1] + p1[1]) / 2, tip[0] - ca * band * .18, tip[1] - sa * band * .18);
    ctx.quadraticCurveTo((tip[0] + p2[0]) / 2, (tip[1] + p2[1]) / 2, (p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2);
    ctx.fillStyle = i % 2 ? 'rgba(236,212,168,.45)' : 'rgba(60,40,30,.22)';
    ctx.fill();
  }
  // 内缘绿色联珠带
  annulus(rx - band * .02, rx + band * .20, '#5c7a62', 1.2);
  const bn = 26;
  for (let i = 0; i < bn; i++) {
    const a = Math.PI + (i + .5) / bn * Math.PI;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * (rx + band * .10), cy + Math.sin(a) * (ry + band * .10), band * .065, 0, TAU);
    ctx.fillStyle = i % 2 ? C.chalk : C.blue3; ctx.fill();
    ctx.strokeStyle = 'rgba(40,28,20,.55)'; ctx.lineWidth = 1; ctx.stroke();
  }
  // 外缘细描边
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    const a = Math.PI + i / N * Math.PI;
    const px = cx + Math.cos(a) * (rx + band * 1.06), py = cy + Math.sin(a) * (ry + band * 1.06);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = 'rgba(236,224,194,.6)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}

// 壸门墙裙
export function drawKhushuBand(ctx, x, y, w, h, seed = 9) {
  const r = mulberry32(seed);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = '#62352a'; ctx.fillRect(x, y, w, h);
  const n = Math.max(3, Math.round(w / (h * 1.6)));
  const uw = w / n;
  for (let i = 0; i < n; i++) {
    const x0 = x + i * uw;
    // 壸门轮廓
    const top = y + h * .14;
    const bot = y + h * .9;
    ctx.beginPath();
    ctx.moveTo(x0 + uw * .1, bot);
    ctx.lineTo(x0 + uw * .1, top + h * .26);
    ctx.bezierCurveTo(x0 + uw * .1, top + h * .12, x0 + uw * .3, top + h * .04, x0 + uw * .5, top);
    ctx.bezierCurveTo(x0 + uw * .7, top + h * .04, x0 + uw * .9, top + h * .12, x0 + uw * .9, top + h * .26);
    ctx.lineTo(x0 + uw * .9, bot);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? '#d3c3a2' : '#c9b48f';
    ctx.fill();
    ctx.strokeStyle = 'rgba(236,224,194,.7)'; ctx.lineWidth = Math.max(2, h * .02); ctx.stroke();
    // 内描线
    ctx.strokeStyle = 'rgba(96,56,38,.5)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x0 + uw * .2, bot - h * .03);
    ctx.lineTo(x0 + uw * .2, top + h * .3);
    ctx.bezierCurveTo(x0 + uw * .2, top + h * .17, x0 + uw * .34, top + h * .12, x0 + uw * .5, top + h * .09);
    ctx.bezierCurveTo(x0 + uw * .66, top + h * .12, x0 + uw * .8, top + h * .17, x0 + uw * .8, top + h * .3);
    ctx.lineTo(x0 + uw * .8, bot - h * .03);
    ctx.stroke();
    // 内部花
    drawBaoxiang(ctx, x0 + uw * .5, y + h * .48, h * .17, seed + i, { outerRing: false });
    // 下沿莲瓣
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.ellipse(x0 + uw * (.3 + k * .2), bot - h * .08, uw * .06, h * .045, 0, 0, TAU);
      ctx.fillStyle = [C.green, C.blue, C.red3][k]; ctx.fill();
      ctx.strokeStyle = 'rgba(60,40,28,.4)'; ctx.stroke();
    }
  }
  // 上下边界
  ctx.fillStyle = 'rgba(232,220,190,.35)';
  ctx.fillRect(x, y, w, h * .025);
  ctx.fillStyle = 'rgba(40,26,18,.35)';
  ctx.fillRect(x, y + h * .94, w, h * .06);
  ctx.restore();
}

// 供养人（一列）
export function drawDonors(ctx, x, y, w, h, seed = 10, n = 7) {
  const r = mulberry32(seed);
  const uw = w / n;
  for (let i = 0; i < n; i++) {
    const cx = x + (i + .5) * uw;
    const hh = h * (.78 + r() * .12);
    const by = y + h * .98;
    const col = [C.red, C.green, C.blue, C.red2, C.chalk][i % 5];
    ctx.save();
    ctx.globalAlpha = .9;
    // 长裙
    ctx.beginPath();
    ctx.moveTo(cx - hh * .14, by - hh * .5);
    ctx.quadraticCurveTo(cx - hh * .22, by - hh * .12, cx - hh * .2, by);
    ctx.quadraticCurveTo(cx, by + hh * .06, cx + hh * .2, by);
    ctx.quadraticCurveTo(cx + hh * .22, by - hh * .12, cx + hh * .14, by - hh * .5);
    ctx.closePath();
    ctx.fillStyle = col; ctx.fill();
    ctx.strokeStyle = 'rgba(46,32,24,.6)'; ctx.lineWidth = 1.2; ctx.stroke();
    // 披帛
    ctx.beginPath();
    ctx.moveTo(cx - hh * .16, by - hh * .46);
    ctx.quadraticCurveTo(cx, by - hh * .38, cx + hh * .16, by - hh * .46);
    ctx.strokeStyle = 'rgba(232,220,190,.6)'; ctx.lineWidth = 2; ctx.stroke();
    // 头
    ctx.beginPath(); ctx.arc(cx, by - hh * .56, hh * .085, 0, TAU);
    ctx.fillStyle = C.skin; ctx.fill();
    ctx.strokeStyle = 'rgba(46,32,24,.6)'; ctx.stroke();
    // 发髻
    ctx.beginPath(); ctx.arc(cx, by - hh * .64, hh * .055, Math.PI, TAU);
    ctx.fillStyle = '#3a2c24'; ctx.fill();
    // 手持莲
    ctx.beginPath();
    ctx.moveTo(cx + hh * .12, by - hh * .36);
    ctx.lineTo(cx + hh * .22, by - hh * .66);
    ctx.strokeStyle = C.greenDark; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx + hh * .23, by - hh * .68, hh * .04, hh * .028, .4, 0, TAU);
    ctx.fillStyle = C.red3; ctx.fill();
    ctx.restore();
  }
}

// ——— 说法图配角 ———
function drawCanopy(ctx, cx, y, w, h, seed) {
  const r = mulberry32(seed);
  ctx.save();
  // 伞盖：微拱的横幔
  ctx.beginPath();
  ctx.moveTo(cx - w * .5, y);
  ctx.quadraticCurveTo(cx, y - h * .55, cx + w * .5, y);
  ctx.lineTo(cx + w * .38, y + h * .32);
  ctx.quadraticCurveTo(cx, y + h * .12, cx - w * .38, y + h * .32);
  ctx.closePath();
  ctx.fillStyle = C.chalk2; ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,28,.6)'; ctx.lineWidth = 2; ctx.stroke();
  // 幔顶华饰
  ctx.beginPath(); ctx.arc(cx, y - h * .32, h * .12, 0, TAU);
  ctx.fillStyle = C.gold; ctx.fill(); ctx.strokeStyle = 'rgba(60,40,28,.55)'; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, y - h * .32, h * .05, 0, TAU); ctx.fillStyle = C.red; ctx.fill();
  // 垂幔小三角
  const n = 7;
  for (let i = 0; i < n; i++) {
    const x0 = cx - w * .4 + i * w * .8 / n;
    const yy = y + h * .28 - Math.sin((i + .5) / n * Math.PI) * h * .10;
    ctx.beginPath();
    ctx.moveTo(x0, yy);
    ctx.quadraticCurveTo(x0 + w * .8 / n * .5, yy + h * .42, x0 + w * .8 / n, yy);
    ctx.fillStyle = [C.red, C.green, C.blue][i % 3];
    ctx.fill();
    ctx.strokeStyle = 'rgba(55,38,26,.4)'; ctx.lineWidth = 1; ctx.stroke();
    // 坠珠
    ctx.beginPath(); ctx.arc(x0 + w * .8 / n * .5, yy + h * .5, h * .045, 0, TAU);
    ctx.fillStyle = C.chalk; ctx.fill();
  }
  // 两侧飘带
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + sgn * w * .48, y);
    ctx.quadraticCurveTo(cx + sgn * w * .62, y + h * .7, cx + sgn * w * .54, y + h * 1.25);
    ctx.strokeStyle = 'rgba(232,220,192,.65)'; ctx.lineWidth = 3; ctx.stroke();
  }
  ctx.restore();
}

function drawStandingBodhisattva(ctx, cx, baseY, h, palette, seed) {
  const r = mulberry32(seed);
  const ink = 'rgba(48,34,26,.65)';
  const headY = baseY - h * .83;
  const hr = h * .075;
  // 头光
  ctx.beginPath(); ctx.arc(cx, headY, h * .125, 0, TAU);
  ctx.fillStyle = palette.halo; ctx.globalAlpha = .55; ctx.fill(); ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(240,228,200,.6)'; ctx.lineWidth = 2; ctx.stroke();
  // 裙
  ctx.beginPath();
  ctx.moveTo(cx - h * .075, baseY - h * .72);
  ctx.quadraticCurveTo(cx - h * .11, baseY - h * .35, cx - h * .13, baseY);
  ctx.quadraticCurveTo(cx, baseY + h * .05, cx + h * .13, baseY);
  ctx.quadraticCurveTo(cx + h * .11, baseY - h * .35, cx + h * .075, baseY - h * .72);
  ctx.closePath();
  ctx.fillStyle = palette.robe; ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = 1.5; ctx.stroke();
  // 裙褶
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * h * .05, baseY - h * .55);
    ctx.quadraticCurveTo(cx + i * h * .075, baseY - h * .2, cx + i * h * .07, baseY - h * .02);
    ctx.strokeStyle = 'rgba(60,40,28,.25)'; ctx.lineWidth = 1; ctx.stroke();
  }
  // 腰带
  ctx.beginPath();
  ctx.moveTo(cx - h * .075, baseY - h * .55);
  ctx.quadraticCurveTo(cx, baseY - h * .51, cx + h * .075, baseY - h * .55);
  ctx.strokeStyle = palette.lining; ctx.lineWidth = h * .045; ctx.stroke();
  // 上身
  ctx.beginPath();
  ctx.moveTo(cx - h * .065, baseY - h * .55);
  ctx.quadraticCurveTo(cx - h * .085, baseY - h * .66, cx - h * .045, baseY - h * .76);
  ctx.lineTo(cx + h * .045, baseY - h * .76);
  ctx.quadraticCurveTo(cx + h * .085, baseY - h * .66, cx + h * .065, baseY - h * .55);
  ctx.closePath();
  ctx.fillStyle = palette.lining; ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = 1.4; ctx.stroke();
  // 披帛
  ctx.beginPath();
  ctx.moveTo(cx - h * .07, baseY - h * .70);
  ctx.quadraticCurveTo(cx - h * .16, baseY - h * .52, cx - h * .17, baseY - h * .42);
  ctx.moveTo(cx + h * .07, baseY - h * .70);
  ctx.quadraticCurveTo(cx + h * .16, baseY - h * .52, cx + h * .17, baseY - h * .42);
  ctx.strokeStyle = 'rgba(238,226,198,.65)'; ctx.lineWidth = 2.2; ctx.stroke();
  // 双臂合十
  ctx.beginPath();
  ctx.moveTo(cx - h * .055, baseY - h * .72);
  ctx.quadraticCurveTo(cx - h * .03, baseY - h * .60, cx - h * .015, baseY - h * .62);
  ctx.moveTo(cx + h * .055, baseY - h * .72);
  ctx.quadraticCurveTo(cx + h * .03, baseY - h * .60, cx + h * .015, baseY - h * .62);
  ctx.strokeStyle = C.skin; ctx.lineWidth = h * .032; ctx.stroke();
  // 头
  ctx.beginPath(); ctx.arc(cx, headY, hr, 0, TAU);
  ctx.fillStyle = C.skin; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.4; ctx.stroke();
  // 发与冠
  ctx.beginPath(); ctx.arc(cx, headY - hr * .55, hr * .6, Math.PI, TAU);
  ctx.fillStyle = '#3a2c24'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx, headY - hr * .95, hr * .48, hr * .3, 0, 0, TAU);
  ctx.fillStyle = C.gold; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, headY - hr * .95, hr * .17, 0, TAU); ctx.fillStyle = C.red; ctx.fill();
  // 脸
  ctx.strokeStyle = 'rgba(52,36,26,.75)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx - hr * .26, headY - hr * .02, hr * .18, .1 * Math.PI, .9 * Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx + hr * .26, headY - hr * .02, hr * .18, .1 * Math.PI, .9 * Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, headY + hr * .38, hr * .14, .1 * Math.PI, .9 * Math.PI); ctx.strokeStyle = C.red; ctx.stroke();
  // 莲座
  ctx.fillStyle = C.greenDark;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath(); ctx.ellipse(cx + i * h * .045, baseY + h * .015, h * .05, h * .022, 0, Math.PI, TAU); ctx.fill();
  }
}

function drawMonk(ctx, cx, baseY, h, seed) {
  const ink = 'rgba(48,34,26,.6)';
  const headY = baseY - h * .84;
  ctx.save();
  // 头光
  ctx.beginPath(); ctx.arc(cx, headY, h * .11, 0, TAU);
  ctx.fillStyle = 'rgba(140,160,120,.35)'; ctx.fill();
  // 袈裟
  ctx.beginPath();
  ctx.moveTo(cx - h * .06, baseY - h * .70);
  ctx.quadraticCurveTo(cx - h * .12, baseY - h * .3, cx - h * .11, baseY);
  ctx.quadraticCurveTo(cx, baseY + h * .04, cx + h * .11, baseY);
  ctx.quadraticCurveTo(cx + h * .12, baseY - h * .3, cx + h * .06, baseY - h * .70);
  ctx.closePath(); ctx.fillStyle = C.red; ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = 1.4; ctx.stroke();
  // 偏袒右肩
  ctx.beginPath();
  ctx.moveTo(cx - h * .055, baseY - h * .68);
  ctx.quadraticCurveTo(cx + h * .02, baseY - h * .50, cx + h * .02, baseY - h * .06);
  ctx.strokeStyle = 'rgba(232,220,192,.5)'; ctx.lineWidth = h * .03; ctx.stroke();
  // 头
  ctx.beginPath(); ctx.arc(cx, headY, h * .075, 0, TAU);
  ctx.fillStyle = C.skin; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.3; ctx.stroke();
  // 五官
  ctx.strokeStyle = 'rgba(50,34,24,.7)'; ctx.lineWidth = .9;
  ctx.beginPath(); ctx.arc(cx - h * .025, headY, h * .015, .1 * Math.PI, .9 * Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx + h * .025, headY, h * .015, .1 * Math.PI, .9 * Math.PI); ctx.stroke();
  ctx.restore();
}

// 主尊坐佛（说法图中心用，较千佛更完整）
function drawMainBuddha(ctx, cx, cy, h) {
  const hr = h * .082;
  const headY = cy - h * .295;
  const ink = 'rgba(45,30,22,.7)';
  // 双光
  ctx.beginPath(); ctx.ellipse(cx, cy - h * .06, h * .40, h * .46, 0, 0, TAU);
  ctx.fillStyle = C.green; ctx.globalAlpha = .38; ctx.fill(); ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(238,226,196,.6)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(cx, cy - h * .06, h * .335, h * .39, 0, 0, TAU);
  ctx.strokeStyle = 'rgba(238,226,196,.4)'; ctx.lineWidth = 1.4; ctx.stroke();
  // 莲座
  const sy = cy + h * .37;
  ctx.fillStyle = C.greenDark;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.ellipse(cx + i * h * .085, sy, h * .075, h * .042, 0, Math.PI, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(55,38,25,.35)'; ctx.lineWidth = 1; ctx.stroke();
  }
  ctx.fillStyle = C.chalkDark;
  ctx.fillRect(cx - h * .3, sy + h * .035, h * .6, h * .035);
  ctx.strokeStyle = 'rgba(55,38,25,.4)'; ctx.strokeRect(cx - h * .3, sy + h * .035, h * .6, h * .035);
  // 双腿（结跏趺坐）
  ctx.beginPath();
  ctx.moveTo(cx - h * .34, cy + h * .27);
  ctx.quadraticCurveTo(cx - h * .20, cy + h * .14, cx - h * .08, cy + h * .16);
  ctx.quadraticCurveTo(cx, cy + h * .10, cx + h * .08, cy + h * .16);
  ctx.quadraticCurveTo(cx + h * .20, cy + h * .14, cx + h * .34, cy + h * .27);
  ctx.quadraticCurveTo(cx + h * .26, cy + h * .38, cx, cy + h * .38);
  ctx.quadraticCurveTo(cx - h * .26, cy + h * .38, cx - h * .34, cy + h * .27);
  ctx.closePath();
  ctx.fillStyle = C.blue; ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.stroke();
  // 衣褶
  ctx.strokeStyle = 'rgba(238,226,196,.35)'; ctx.lineWidth = 1.6;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * h * .11, cy + h * .18);
    ctx.quadraticCurveTo(cx + i * h * .13, cy + h * .28, cx + i * h * .10, cy + h * .35);
    ctx.stroke();
  }
  // 躯干：内袍
  ctx.beginPath();
  ctx.moveTo(cx - h * .17, cy - h * .20);
  ctx.quadraticCurveTo(cx - h * .20, cy - h * .02, cx - h * .20, cy + h * .14);
  ctx.lineTo(cx + h * .20, cy + h * .14);
  ctx.quadraticCurveTo(cx + h * .20, cy - h * .02, cx + h * .17, cy - h * .20);
  ctx.closePath();
  ctx.fillStyle = C.green; ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.stroke();
  // 外袍：自左肩斜披
  ctx.beginPath();
  ctx.moveTo(cx - h * .18, cy - h * .21);
  ctx.quadraticCurveTo(cx - h * .02, cy - h * .14, cx + h * .18, cy - h * .06);
  ctx.quadraticCurveTo(cx + h * .21, cy + h * .06, cx + h * .20, cy + h * .16);
  ctx.lineTo(cx + h * .06, cy + h * .15);
  ctx.quadraticCurveTo(cx + h * .02, cy - h * .06, cx - h * .10, cy + h * .15);
  ctx.quadraticCurveTo(cx - h * .20, cy + h * .07, cx - h * .18, cy - h * .21);
  ctx.closePath();
  ctx.fillStyle = C.red; ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = 1.8; ctx.stroke();
  // 袍面褶
  ctx.strokeStyle = 'rgba(235,214,180,.32)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(cx - h * .12 + i * h * .07, cy - h * .10 + i * h * .02);
    ctx.quadraticCurveTo(cx - h * .10 + i * h * .05, cy + h * .02, cx - h * .02 + i * h * .02, cy + h * .12);
    ctx.stroke();
  }
  // 右肩内衬
  ctx.beginPath();
  ctx.moveTo(cx + h * .16, cy - h * .20);
  ctx.quadraticCurveTo(cx + h * .09, cy - h * .08, cx + h * .10, cy + h * .02);
  ctx.strokeStyle = C.chalk2; ctx.lineWidth = h * .035; ctx.stroke();
  // 手臂与袖
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + sgn * h * .17, cy - h * .17);
    ctx.quadraticCurveTo(cx + sgn * h * .25, cy - h * .02, cx + sgn * h * .12, cy + h * .13);
    ctx.strokeStyle = C.red; ctx.lineWidth = h * .09; ctx.lineCap = 'round'; ctx.stroke();
    ctx.strokeStyle = ink; ctx.lineWidth = 1.5; ctx.stroke();
  }
  // 结印双手
  ctx.beginPath();
  ctx.ellipse(cx, cy + h * .135, h * .095, h * .045, 0, 0, TAU);
  ctx.fillStyle = C.skin; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy + h * .12, h * .022, .1 * Math.PI, .9 * Math.PI);
  ctx.strokeStyle = 'rgba(100,65,42,.5)'; ctx.lineWidth = 1.2; ctx.stroke();
  // 颈
  ctx.beginPath(); ctx.ellipse(cx, cy - h * .225, h * .05, h * .035, 0, 0, TAU);
  ctx.fillStyle = C.skin2; ctx.fill();
  // 头
  ctx.beginPath(); ctx.ellipse(cx, headY, hr, hr * 1.12, 0, 0, TAU);
  ctx.fillStyle = C.skin; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.stroke();
  // 发帽
  ctx.beginPath();
  ctx.ellipse(cx, headY - hr * .45, hr * 1.02, hr * .62, 0, Math.PI, TAU);
  ctx.fillStyle = '#3b2b23'; ctx.fill();
  // 肉髻
  ctx.beginPath(); ctx.arc(cx, headY - hr * 1.16, hr * .34, 0, TAU);
  ctx.fillStyle = C.skin; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.5; ctx.stroke();
  // 耳
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + sgn * hr * .92, headY + hr * .12, hr * .16, hr * .45, 0, 0, TAU);
    ctx.fillStyle = C.skin2; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.2; ctx.stroke();
  }
  // 面：低垂眼、眉、鼻、唇、白毫
  ctx.strokeStyle = 'rgba(60,40,28,.78)'; ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.2, hr * .075);
  ctx.beginPath(); ctx.arc(cx - hr * .38, headY - hr * .02, hr * .24, .12 * Math.PI, .88 * Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx + hr * .38, headY - hr * .02, hr * .24, .12 * Math.PI, .88 * Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - hr * .60, headY - hr * .22); ctx.quadraticCurveTo(cx - hr * .38, headY - hr * .32, cx - hr * .16, headY - hr * .22); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + hr * .16, headY - hr * .22); ctx.quadraticCurveTo(cx + hr * .38, headY - hr * .32, cx + hr * .60, headY - hr * .22); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, headY - hr * .04); ctx.lineTo(cx, headY + hr * .22);
  ctx.quadraticCurveTo(cx + hr * .12, headY + hr * .30, cx + hr * .15, headY + hr * .24); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - hr * .22, headY + hr * .52); ctx.quadraticCurveTo(cx, headY + hr * .66, cx + hr * .22, headY + hr * .52);
  ctx.strokeStyle = 'rgba(140,60,45,.85)'; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, headY - hr * .36, hr * .055, 0, TAU); ctx.fillStyle = C.red2; ctx.fill();
  // 衣纹金边
  ctx.strokeStyle = 'rgba(218,180,115,.5)'; ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cx - h * .19, cy + h * .10);
  ctx.quadraticCurveTo(cx, cy + h * .20, cx + h * .19, cy + h * .10);
  ctx.stroke();
}

// 说法图（含主尊、胁侍、飞天、供养人）
export function drawTeachingScene(ctx, w, h, seed = 11) {
  const r = mulberry32(seed);
  ctx.save();
  // 底色
  ctx.fillStyle = '#884630'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) {
    const x = r() * w, y = r() * h, rad = rand(r, 20, 160);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, r() < .5 ? 'rgba(200,120,80,.07)' : 'rgba(40,30,20,.09)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill();
  }
  // 边框
  ctx.strokeStyle = C.chalk; ctx.lineWidth = 5; ctx.strokeRect(5, 5, w - 10, h - 10);
  ctx.strokeStyle = 'rgba(60,40,28,.65)'; ctx.lineWidth = 1.5; ctx.strokeRect(12, 12, w - 24, h - 24);
  // 地面
  ctx.fillStyle = 'rgba(104,58,40,.55)';
  ctx.fillRect(14, h * .82, w - 28, h * .16);
  ctx.strokeStyle = 'rgba(232,220,192,.25)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(14, h * .82); ctx.lineTo(w - 14, h * .82); ctx.stroke();
  // 华盖
  drawCanopy(ctx, w * .5, h * .135, w * .34, h * .11, seed + 1);
  // 主尊外光
  const cx = w * .5, cy = h * .45;
  ctx.beginPath(); ctx.ellipse(cx, cy - h * .01, w * .205, h * .345, 0, 0, TAU);
  ctx.fillStyle = C.green; ctx.globalAlpha = .30; ctx.fill(); ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(238,226,196,.55)'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(cx, cy - h * .01, w * .175, h * .30, 0, 0, TAU);
  ctx.strokeStyle = 'rgba(238,226,196,.4)'; ctx.lineWidth = 1.5; ctx.stroke();
  // 须弥座
  ctx.fillStyle = C.blue; ctx.globalAlpha = .6;
  ctx.fillRect(w * .34, h * .77, w * .32, h * .06);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(52,36,26,.5)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(w * .34, h * .77, w * .32, h * .06);
  // 主尊
  drawMainBuddha(ctx, cx, cy, h * .54);
  // 胁侍
  drawStandingBodhisattva(ctx, w * .235, h * .83, h * .34, SCHEMES[0], seed + 2);
  drawStandingBodhisattva(ctx, w * .765, h * .83, h * .34, SCHEMES[2], seed + 3);
  // 弟子
  drawMonk(ctx, w * .375, h * .82, h * .27, seed + 4);
  drawMonk(ctx, w * .625, h * .82, h * .27, seed + 5);
  // 上方飞天（两角）
  for (const sgn of [-1, 1]) {
    ctx.save();
    ctx.translate(cx + sgn * w * .35, h * .26);
    ctx.rotate(sgn * .24);
    drawApsaraLite(ctx, sgn, w * .075, sgn > 0 ? C.green : C.blue);
    ctx.restore();
  }
  // 云气
  ctx.globalAlpha = .45;
  drawCloud(ctx, w * .16, h * .34, w * .05, seed + 6, { fill: C.green3, edge: 'rgba(240,228,200,.6)' });
  drawCloud(ctx, w * .84, h * .38, w * .045, seed + 7, { fill: C.blue3, edge: 'rgba(240,228,200,.6)' });
  ctx.globalAlpha = 1;
  // 散花
  for (let i = 0; i < 60; i++) {
    const x = r() * w, y = r() * h;
    ctx.fillStyle = [C.chalk, C.red3, C.green3, C.blue2][i % 4];
    ctx.globalAlpha = .55;
    ctx.beginPath(); ctx.arc(x, y, rand(r, 1.2, 3.2), 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // 供养人
  drawDonors(ctx, w * .07, h * .862, w * .86, h * .105, seed + 8, 9);
  ctx.restore();
}

// 小型装饰飞天（说法图内）
function drawApsaraLite(ctx, dir, s, col) {
  ctx.save();
  ctx.scale(dir, 1);
  ctx.strokeStyle = 'rgba(52,38,28,.7)'; ctx.lineWidth = 1.4;
  // 长裙拖尾
  ctx.beginPath();
  ctx.moveTo(0, s * .1);
  ctx.bezierCurveTo(-s * .8, s * .18, -s * 1.5, s * .02, -s * 1.9, s * .28);
  ctx.bezierCurveTo(-s * 1.4, s * .36, -s * .7, s * .35, 0, s * .26);
  ctx.closePath();
  ctx.fillStyle = col; ctx.fill(); ctx.stroke();
  // 腿
  ctx.beginPath();
  ctx.moveTo(0, s * .12); ctx.quadraticCurveTo(s * .2, s * .34, s * .32, s * .26);
  ctx.strokeStyle = C.skin2; ctx.lineWidth = s * .08; ctx.stroke();
  // 身
  ctx.beginPath();
  ctx.ellipse(0, 0, s * .14, s * .3, .35, 0, TAU);
  ctx.fillStyle = C.skin; ctx.fill(); ctx.strokeStyle = 'rgba(52,38,28,.6)'; ctx.lineWidth = 1.2; ctx.stroke();
  // 头
  ctx.beginPath(); ctx.arc(s * .13, -s * .34, s * .12, 0, TAU);
  ctx.fillStyle = C.skin; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(s * .10, -s * .47, s * .075, 0, TAU);
  ctx.fillStyle = '#3a2c24'; ctx.fill();
  // 臂
  ctx.beginPath(); ctx.moveTo(0, -s * .12); ctx.quadraticCurveTo(s * .3, -s * .22, s * .46, -s * .12);
  ctx.strokeStyle = C.skin2; ctx.lineWidth = s * .065; ctx.stroke();
  // 飘带
  ctx.beginPath();
  ctx.moveTo(-s * .08, -s * .1);
  ctx.bezierCurveTo(-s * .6, -s * .5, -s * 1.4, -s * .25, -s * 1.75, s * .06);
  ctx.strokeStyle = 'rgba(238,228,200,.8)'; ctx.lineWidth = s * .045; ctx.stroke();
  ctx.restore();
}

// 飞天：自适应 canvas，透明底，线描平涂。variant 0 花盘 1 莲花 2 横笛 3 撒花
export function drawApsara(w, h, variant, seed = 20) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  const r = mulberry32(seed + variant * 17);
  const col = [C.red, C.green, C.blue, C.red2][variant % 4];
  const col2 = [C.green2, C.blue2, C.chalk2, C.green3][variant % 4];
  const ink = 'rgba(45,32,25,.88)';
  const s = w * 0.30;

  ctx.save();
  ctx.translate(w * .54, h * .40);
  ctx.rotate(-.10);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';

  // ——— 云气（身下） ———
  ctx.save();
  ctx.globalAlpha = .6;
  drawCloud(ctx, -s * 1.0, s * .72, s * .30, seed + 2, { fill: C.green3, edge: 'rgba(240,230,204,.75)' });
  ctx.restore();

  // ——— 身后飘带（先画，压在身上） ———
  const backRibbons = [
    { off: -s * .10, a: .85, col: 'rgba(232,220,192,.55)' },
    { off: s * .12, a: .5, col: 'rgba(90,130,145,.38)' }
  ];
  for (const rb of backRibbons) {
    ctx.beginPath();
    ctx.moveTo(s * .30, -s * .30 + rb.off);
    ctx.bezierCurveTo(s * .05, -s * .85 + rb.off, -s * .95, -s * .75 + rb.off, -s * 1.65, -s * .95 + rb.off);
    ctx.bezierCurveTo(-s * 1.9, -s * 1.02 + rb.off, -s * 2.05, -s * .78 + rb.off, -s * 1.9, -s * .62 + rb.off);
    ctx.strokeStyle = rb.col; ctx.lineWidth = s * .05; ctx.stroke();
  }

  // ——— 长裙（多层，尾端分三尖） ———
  // 深色衬里
  ctx.beginPath();
  ctx.moveTo(-s * .04, s * .06);
  ctx.bezierCurveTo(-s * .70, -s * .14, -s * 1.50, -s * .06, -s * 2.18, -s * .18);
  ctx.quadraticCurveTo(-s * 2.02, s * .06, -s * 1.74, s * .10);
  ctx.quadraticCurveTo(-s * 1.56, s * .26, -s * 1.22, s * .18);
  ctx.quadraticCurveTo(-s * .94, s * .42, -s * .58, s * .30);
  ctx.quadraticCurveTo(-s * .26, s * .47, s * .10, s * .36);
  ctx.bezierCurveTo(s * .16, s * .26, s * .10, s * .14, -s * .04, s * .06);
  ctx.closePath();
  ctx.fillStyle = col2; ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = 2.2; ctx.stroke();

  // 主裙面
  ctx.beginPath();
  ctx.moveTo(-s * .02, s * .04);
  ctx.bezierCurveTo(-s * .66, -s * .18, -s * 1.44, -s * .04, -s * 2.10, -s * .14);
  ctx.quadraticCurveTo(-s * 1.84, s * .10, -s * 1.58, s * .10);
  ctx.quadraticCurveTo(-s * 1.28, s * .30, -s * .96, s * .20);
  ctx.quadraticCurveTo(-s * .60, s * .38, -s * .24, s * .28);
  ctx.quadraticCurveTo(-s * .06, s * .24, -s * .02, s * .04);
  ctx.closePath();
  ctx.fillStyle = col; ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.stroke();

  // 裙面褶：顺尾而下的弧线
  ctx.strokeStyle = 'rgba(244,232,204,.42)'; ctx.lineWidth = s * .018;
  for (let i = 0; i < 4; i++) {
    const t = i / 4;
    ctx.beginPath();
    ctx.moveTo(s * (-.02 - t * .1), s * (.10 + t * .14));
    ctx.bezierCurveTo(-s * (.6 + t * .35), -s * (.10 + t * .04), -s * (1.2 + t * .3), s * (.02 + t * .10), -s * (1.85 + t * .12), s * (.06 + t * .05));
    ctx.stroke();
  }
  // 裙缘白边
  ctx.beginPath();
  ctx.moveTo(-s * 2.08, -s * .13);
  ctx.quadraticCurveTo(-s * 1.84, s * .10, -s * 1.58, s * .10);
  ctx.quadraticCurveTo(-s * 1.28, s * .30, -s * .96, s * .20);
  ctx.quadraticCurveTo(-s * .60, s * .38, -s * .24, s * .28);
  ctx.strokeStyle = 'rgba(244,233,206,.5)'; ctx.lineWidth = s * .022; ctx.stroke();

  // ——— 腿 ———
  ctx.beginPath();
  ctx.moveTo(-s * .02, s * .12);
  ctx.bezierCurveTo(s * .18, s * .22, s * .42, s * .28, s * .50, s * .40);
  ctx.bezierCurveTo(s * .38, s * .50, s * .16, s * .54, s * .02, s * .50);
  ctx.bezierCurveTo(-s * .10, s * .42, -s * .12, s * .26, -s * .02, s * .12);
  ctx.closePath();
  ctx.fillStyle = C.skin2; ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.stroke();
  // 膝弯
  ctx.beginPath();
  ctx.moveTo(s * .12, s * .36);
  ctx.quadraticCurveTo(s * .30, s * .44, s * .42, s * .40);
  ctx.strokeStyle = 'rgba(120,80,52,.45)'; ctx.lineWidth = 1.4; ctx.stroke();
  // 脚踝与脚
  ctx.beginPath();
  ctx.ellipse(-s * .02, s * .52, s * .11, s * .045, .35, 0, TAU);
  ctx.fillStyle = C.skin; ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = 1.6; ctx.stroke();
  // 脚镯
  ctx.beginPath(); ctx.arc(-s * .02, s * .51, s * .05, .2, Math.PI - .2);
  ctx.strokeStyle = C.gold; ctx.lineWidth = 2; ctx.stroke();

  // ——— 后臂 ———
  ctx.beginPath();
  ctx.moveTo(s * .26, -s * .24);
  ctx.bezierCurveTo(s * .08, -s * .04, -s * .04, s * .10, s * .12, s * .20);
  ctx.strokeStyle = C.skin2; ctx.lineWidth = s * .085; ctx.stroke();
  ctx.strokeStyle = ink; ctx.lineWidth = 1.6; ctx.stroke();
  // 手
  ctx.beginPath(); ctx.ellipse(s * .15, s * .21, s * .045, s * .03, .2, 0, TAU);
  ctx.fillStyle = C.skin; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.2; ctx.stroke();

  // ——— 躯干 ———
  ctx.beginPath();
  ctx.moveTo(s * .30, -s * .34);
  ctx.bezierCurveTo(s * .40, -s * .18, s * .32, -s * .02, s * .16, s * .06);
  ctx.bezierCurveTo(s * .08, s * .14, s * .02, s * .18, -s * .03, s * .16);
  ctx.bezierCurveTo(-s * .10, s * .02, -s * .06, -s * .22, s * .06, -s * .34);
  ctx.bezierCurveTo(s * .14, -s * .42, s * .24, -s * .42, s * .30, -s * .34);
  ctx.closePath();
  ctx.fillStyle = C.skin; ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = 2.2; ctx.stroke();
  // 胸腹中线
  ctx.beginPath();
  ctx.moveTo(s * .21, -s * .28);
  ctx.quadraticCurveTo(s * .10, -s * .10, s * .06, s * .10);
  ctx.strokeStyle = 'rgba(150,105,72,.4)'; ctx.lineWidth = 1.3; ctx.stroke();

  // 抹胸
  ctx.beginPath();
  ctx.moveTo(s * .02, -s * .30);
  ctx.quadraticCurveTo(s * .15, -s * .22, s * .30, -s * .28);
  ctx.quadraticCurveTo(s * .24, -s * .08, s * .10, -s * .02);
  ctx.quadraticCurveTo(-s * .01, -s * .12, s * .02, -s * .30);
  ctx.closePath();
  ctx.fillStyle = col2; ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = 1.6; ctx.stroke();
  // 腰裙束带
  ctx.beginPath();
  ctx.moveTo(-s * .06, s * .04);
  ctx.quadraticCurveTo(s * .10, s * .18, s * .30, s * .10);
  ctx.strokeStyle = C.blueDark; ctx.lineWidth = s * .055; ctx.stroke();
  ctx.strokeStyle = 'rgba(238,226,198,.5)'; ctx.lineWidth = 1.2; ctx.stroke();
  // 腰带垂坠
  ctx.beginPath();
  ctx.moveTo(s * .10, s * .12);
  ctx.quadraticCurveTo(s * .02, s * .30, -s * .10, s * .34);
  ctx.strokeStyle = C.red3; ctx.lineWidth = s * .025; ctx.stroke();

  // ——— 头颈 ———
  ctx.beginPath();
  ctx.moveTo(s * .20, -s * .36);
  ctx.quadraticCurveTo(s * .24, -s * .44, s * .32, -s * .44);
  ctx.lineTo(s * .40, -s * .38);
  ctx.strokeStyle = C.skin; ctx.lineWidth = s * .10; ctx.stroke();
  // 头
  ctx.beginPath();
  ctx.ellipse(s * .42, -s * .56, s * .155, s * .19, -.14, 0, TAU);
  ctx.fillStyle = C.skin; ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = 2.4; ctx.stroke();
  // 发：后发包覆住左半
  ctx.beginPath();
  ctx.ellipse(s * .33, -s * .64, s * .135, s * .17, -.2, .25 * Math.PI, 1.62 * Math.PI);
  ctx.fillStyle = '#33261f'; ctx.fill();
  // 高髻：双环
  ctx.beginPath(); ctx.ellipse(s * .33, -s * .80, s * .10, s * .085, -.3, 0, TAU);
  ctx.fillStyle = '#33261f'; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(s * .25, -s * .90, s * .055, s * .045, -.6, 0, TAU);
  ctx.fillStyle = '#33261f'; ctx.fill();
  // 鬓发
  ctx.beginPath();
  ctx.moveTo(s * .30, -s * .62);
  ctx.quadraticCurveTo(s * .27, -s * .50, s * .31, -s * .43);
  ctx.strokeStyle = '#33261f'; ctx.lineWidth = s * .035; ctx.stroke();

  // 五官（侧脸朝右）
  ctx.strokeStyle = ink; ctx.lineWidth = 1.6;
  // 眉
  ctx.beginPath(); ctx.moveTo(s * .46, -s * .625); ctx.quadraticCurveTo(s * .52, -s * .655, s * .56, -s * .625); ctx.stroke();
  // 眼
  ctx.beginPath(); ctx.arc(s * .515, -s * .585, s * .026, .12 * Math.PI, .95 * Math.PI); ctx.lineWidth = 1.8; ctx.stroke();
  // 鼻
  ctx.beginPath(); ctx.moveTo(s * .555, -s * .61); ctx.quadraticCurveTo(s * .60, -s * .55, s * .565, -s * .525); ctx.stroke();
  // 唇
  ctx.beginPath(); ctx.arc(s * .545, -s * .475, s * .033, .15 * Math.PI, .85 * Math.PI); ctx.fillStyle = C.red3; ctx.fill();
  ctx.strokeStyle = 'rgba(110,50,40,.55)'; ctx.lineWidth = 1; ctx.stroke();
  // 耳 & 耳铛
  ctx.beginPath(); ctx.ellipse(s * .36, -s * .53, s * .03, s * .05, 0, 0, TAU);
  ctx.fillStyle = C.skin2; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.beginPath(); ctx.arc(s * .35, -s * .45, s * .018, 0, TAU); ctx.fillStyle = C.gold; ctx.fill();
  // 花钿
  ctx.beginPath(); ctx.arc(s * .47, -s * .68, s * .014, 0, TAU); ctx.fillStyle = C.red2; ctx.fill();
  // 宝冠
  ctx.beginPath();
  ctx.moveTo(s * .31, -s * .72);
  ctx.quadraticCurveTo(s * .40, -s * .80, s * .49, -s * .70);
  ctx.lineTo(s * .45, -s * .68);
  ctx.quadraticCurveTo(s * .38, -s * .73, s * .33, -s * .68);
  ctx.closePath(); ctx.fillStyle = C.gold; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1; ctx.stroke();
  ctx.beginPath(); ctx.arc(s * .40, -s * .74, s * .012, 0, TAU); ctx.fillStyle = C.red; ctx.fill();

  // ——— 前臂 + 持物 ———
  ctx.lineCap = 'round';
  let handX, handY;
  if (variant === 0) {
    // 花盘
    ctx.beginPath();
    ctx.moveTo(s * .28, -s * .30);
    ctx.bezierCurveTo(s * .50, -s * .38, s * .62, -s * .30, s * .82, -s * .34);
    ctx.strokeStyle = C.skin; ctx.lineWidth = s * .08; ctx.stroke();
    ctx.strokeStyle = ink; ctx.lineWidth = 1.5; ctx.stroke();
    handX = s * .84; handY = -s * .34;
    // 盘
    ctx.beginPath(); ctx.ellipse(s * .98, -s * .33, s * .18, s * .05, .08, 0, TAU);
    ctx.fillStyle = C.gold; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(s * .98, -s * .35, s * .15, s * .04, .08, 0, TAU);
    ctx.fillStyle = 'rgba(120,80,45,.5)'; ctx.fill();
    // 花朵
    for (let i = 0; i < 6; i++) {
      const bx = s * (.86 + i * .048);
      const by = -s * .40 - Math.sin(i * 1.7) * s * .03;
      for (let k = 0; k < 5; k++) {
        const a = k / 5 * TAU;
        ctx.beginPath();
        ctx.ellipse(bx + Math.cos(a) * s * .025, by + Math.sin(a) * s * .022, s * .023, s * .012, a, 0, TAU);
        ctx.fillStyle = [C.red3, C.chalk, C.blue2, C.green2, C.red2, C.chalk][i];
        ctx.fill();
      }
      ctx.beginPath(); ctx.arc(bx, by, s * .012, 0, TAU); ctx.fillStyle = C.gold; ctx.fill();
    }
  } else if (variant === 1) {
    // 莲花
    ctx.beginPath();
    ctx.moveTo(s * .28, -s * .32);
    ctx.bezierCurveTo(s * .46, -s * .40, s * .58, -s * .50, s * .72, -s * .58);
    ctx.strokeStyle = C.skin; ctx.lineWidth = s * .078; ctx.stroke();
    ctx.strokeStyle = ink; ctx.lineWidth = 1.5; ctx.stroke();
    handX = s * .72; handY = -s * .58;
    // 茎
    ctx.beginPath(); ctx.moveTo(s * .70, -s * .56); ctx.lineTo(s * .76, -s * .74);
    ctx.strokeStyle = C.greenDark; ctx.lineWidth = s * .025; ctx.stroke();
    // 花
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * TAU - .4;
      ctx.beginPath();
      ctx.ellipse(s * .76 + Math.cos(a) * s * .055, -s * .77 + Math.sin(a) * s * .05, s * .055, s * .026, a, 0, TAU);
      ctx.fillStyle = i % 2 ? C.red3 : C.chalk; ctx.fill();
      ctx.strokeStyle = 'rgba(80,45,32,.55)'; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(s * .76, -s * .77, s * .028, 0, TAU); ctx.fillStyle = C.gold; ctx.fill();
  } else if (variant === 2) {
    // 横笛
    ctx.beginPath();
    ctx.moveTo(s * .28, -s * .30);
    ctx.bezierCurveTo(s * .48, -s * .28, s * .54, -s * .44, s * .60, -s * .45);
    ctx.strokeStyle = C.skin; ctx.lineWidth = s * .075; ctx.stroke();
    ctx.strokeStyle = ink; ctx.lineWidth = 1.4; ctx.stroke();
    // 笛
    ctx.beginPath(); ctx.moveTo(s * .50, -s * .525); ctx.lineTo(s * .88, -s * .465);
    ctx.strokeStyle = '#c39a5d'; ctx.lineWidth = s * .038; ctx.stroke();
    ctx.strokeStyle = 'rgba(60,38,24,.7)'; ctx.lineWidth = 1; ctx.stroke();
    for (let i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.arc(s * (.57 + i * .06), -s * (.516 - i * .013) - s * .01, s * .007, 0, TAU);
      ctx.fillStyle = 'rgba(50,32,22,.8)'; ctx.fill();
    }
    // 另一只手
    ctx.beginPath(); ctx.moveTo(s * .26, -s * .28); ctx.quadraticCurveTo(s * .44, -s * .46, s * .55, -s * .50);
    ctx.strokeStyle = C.skin2; ctx.lineWidth = s * .06; ctx.stroke();
    // 笛穗
    ctx.beginPath(); ctx.moveTo(s * .88, -s * .465); ctx.quadraticCurveTo(s * .93, -s * .40, s * .94, -s * .34);
    ctx.strokeStyle = C.red3; ctx.lineWidth = s * .02; ctx.stroke();
    handX = s * .72; handY = -s * .49;
  } else {
    // 撒花
    ctx.beginPath();
    ctx.moveTo(s * .28, -s * .32);
    ctx.bezierCurveTo(s * .46, -s * .55, s * .58, -s * .72, s * .74, -s * .80);
    ctx.strokeStyle = C.skin; ctx.lineWidth = s * .08; ctx.stroke();
    ctx.strokeStyle = ink; ctx.lineWidth = 1.5; ctx.stroke();
    handX = s * .75; handY = -s * .81;
    ctx.beginPath(); ctx.ellipse(s * .75, -s * .81, s * .035, s * .025, .4, 0, TAU);
    ctx.fillStyle = C.skin2; ctx.fill();
    // 指间花
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.ellipse(s * (.78 + i * .025), -s * (.85 + i * .02), s * .03, s * .016, i, 0, TAU);
      ctx.fillStyle = [C.red3, C.chalk, C.blue3][i]; ctx.fill();
    }
    // 飞散花瓣
    for (let i = 0; i < 20; i++) {
      const a = rand(r, 0, TAU), rad = rand(r, s * .07, s * .55);
      const px = s * .74 + Math.cos(a) * rad, py = -s * .86 + Math.sin(a) * rad * .8;
      ctx.beginPath(); ctx.ellipse(px, py, s * .026, s * .014, a, 0, TAU);
      ctx.fillStyle = [C.red3, C.chalk, C.blue3, C.green3][i % 4];
      ctx.globalAlpha = .85; ctx.fill(); ctx.globalAlpha = 1;
    }
  }
  // 手腕镯
  ctx.beginPath(); ctx.arc(handX, handY, s * .026, 0, TAU);
  ctx.strokeStyle = C.gold; ctx.lineWidth = 2; ctx.stroke();

  // ——— 前飘带：绕身两条 ———
  const frontRibbons = [
    { col: 'rgba(240,228,200,.92)', w: .052, path: [[s * .18, -s * .22], [-s * .35, -s * .55], [-s * 1.15, -s * .42], [-s * 1.62, -s * .10], [-s * 1.85, s * .16]] },
    { col: 'rgba(120,150,160,.75)', w: .04, path: [[s * .12, s * .06], [-s * .52, s * .32], [-s * 1.05, s * .30], [-s * 1.62, s * .50], [-s * 1.95, s * .42]] }
  ];
  for (const rb of frontRibbons) {
    const p = rb.path;
    ctx.beginPath();
    ctx.moveTo(p[0][0], p[0][1]);
    ctx.bezierCurveTo(p[1][0], p[1][1], p[2][0], p[2][1], p[3][0], p[3][1]);
    ctx.quadraticCurveTo(p[4][0], p[4][1], p[4][0] - s * .02, p[4][1] + s * .03);
    ctx.strokeStyle = rb.col; ctx.lineWidth = s * rb.w; ctx.stroke();
    ctx.strokeStyle = 'rgba(60,42,30,.35)'; ctx.lineWidth = 1; ctx.stroke();
  }
  // 飘带末端铃
  ctx.beginPath(); ctx.arc(-s * 1.86, s * .19, s * .022, 0, TAU); ctx.fillStyle = C.gold; ctx.fill();

  ctx.restore();

  // 做旧：轻
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  const rr = mulberry32(seed + 7);
  for (let i = 0; i < 14; i++) {
    const x = rr() * w, y = rr() * h, rad = rand(rr, 10, 46);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `rgba(150,120,86,${rand(rr, .03, .08)})`);
    g.addColorStop(1, 'rgba(150,120,86,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill();
  }
  ctx.restore();
  return cv;
}
