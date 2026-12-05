// 把当前视角合成一幅绢本水墨画稿：纸底、淡墨、题款、印章
import { rr, rnd } from './util.js';

const SERIF = '"Noto Serif CJK SC", "Source Han Serif SC", "Songti SC", "STSong", serif';
const POEM = ['柳色低笼汴水岸', '橹声轻过画中桥'];

function vtext(g, text, x, y, size, color, gap = 1.18, weight = 400) {
  g.font = `${weight} ${size}px ${SERIF}`;
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  let row = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === ' ' || ch === '，' || ch === '。') continue;
    g.fillText(ch, x, y + row * size * gap);
    row++;
  }
  return y + row * size * gap;
}

function seal(g, x, y, s, ch, alpha = 0.92) {
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = '#a8462f';
  g.beginPath();
  const r = Math.max(2, s * 0.08);
  g.moveTo(x + r, y);
  g.lineTo(x + s - r, y);
  g.quadraticCurveTo(x + s, y, x + s, y + r);
  g.lineTo(x + s, y + s - r);
  g.quadraticCurveTo(x + s, y + s, x + s - r, y + s);
  g.lineTo(x + r, y + s);
  g.quadraticCurveTo(x, y + s, x, y + s - r);
  g.lineTo(x, y + r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(247,238,217,0.94)';
  g.font = `600 ${s * 0.56}px ${SERIF}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(ch, x + s / 2, y + s / 2 + s * 0.03);
  g.restore();
}

export function composePainting(source, opt = {}) {
  const W = 1440, H = 960;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');

  /* ---------- 绢底 ---------- */
  g.fillStyle = '#e8ddc3';
  g.fillRect(0, 0, W, H);
  // 经纬与纸纹
  for (let i = 0; i < 2600; i++) {
    const warm = rnd() < 0.6;
    g.fillStyle = warm
      ? `rgba(${rnd() < 0.5 ? '214,199,168' : '246,239,222'},${rr(0.02, 0.08)})`
      : `rgba(120,104,80,${rr(0.01, 0.045)})`;
    g.fillRect(rr(0, W), rr(0, H), rr(1, 3), rr(6, 46));
  }
  // 纸色不均
  for (let i = 0; i < 26; i++) {
    const x = rr(0, W), y = rr(0, H), r = rr(120, 380);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(178,158,120,${rr(0.03, 0.08)})`);
    gr.addColorStop(1, 'rgba(178,158,120,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  }

  /* ---------- 画面 ---------- */
  const mx = 78, my = 84, mw = W - mx * 2, mh = H - my - 138;
  const sw = source.width || 1, sh = source.height || 1;
  const scale = Math.max(mw / sw, mh / sh);
  const dw = sw * scale, dh = sh * scale;
  const dx = mx + (mw - dw) / 2;
  const dy = my + (mh - dh) / 2;

  g.save();
  g.beginPath();
  g.rect(mx, my, mw, mh);
  g.clip();

  // 淡墨
  g.globalCompositeOperation = 'multiply';
  g.filter = 'grayscale(1) contrast(1.32) brightness(1.0) sepia(0.28)';
  g.globalAlpha = 0.88;
  g.drawImage(source, dx, dy, dw, dh);
  // 墨韵（模糊叠影，压出墨线）
  g.filter = 'grayscale(1) contrast(1.5) brightness(0.96) blur(3px)';
  g.globalAlpha = 0.3;
  g.drawImage(source, dx, dy, dw, dh);
  g.filter = 'none';
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  // 绢上淡墨：轻提暗部
  g.fillStyle = 'rgba(234,224,199,0.14)';
  g.fillRect(mx, my, mw, mh);

  // 画面里的水汽
  for (let i = 0; i < 5; i++) {
    const x = mx + rr(0, mw), y = my + rr(0, mh * 0.5), r = rr(140, 340);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(246,240,226,${rr(0.06, 0.12)})`);
    gr.addColorStop(1, 'rgba(246,240,226,0)');
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // 四周淡墨压边
  const vg = g.createRadialGradient(mx + mw / 2, my + mh / 2, mh * 0.32, mx + mw / 2, my + mh / 2, mw * 0.72);
  vg.addColorStop(0, 'rgba(60,50,36,0)');
  vg.addColorStop(1, 'rgba(60,50,36,0.22)');
  g.fillStyle = vg;
  g.fillRect(mx, my, mw, mh);
  // 几处墨渍
  for (let i = 0; i < 6; i++) {
    const bx = mx + (i % 2 ? rr(mw * 0.68, mw) : rr(0, mw * 0.32));
    const by = my + rr(0, mh);
    const r = rr(60, 170);
    const bg = g.createRadialGradient(bx, by, 0, bx, by, r);
    bg.addColorStop(0, `rgba(52,44,32,${rr(0.04, 0.1)})`);
    bg.addColorStop(1, 'rgba(52,44,32,0)');
    g.fillStyle = bg;
    g.fillRect(bx - r, by - r, r * 2, r * 2);
  }
  g.restore();

  // 画框与内衬线
  g.strokeStyle = 'rgba(58,48,34,0.55)';
  g.lineWidth = 2.5;
  g.strokeRect(mx - 8, my - 8, mw + 16, mh + 16);
  g.strokeStyle = 'rgba(58,48,34,0.22)';
  g.lineWidth = 1;
  g.strokeRect(mx - 2, my - 2, mw + 4, mh + 4);

  /* ---------- 题款 ---------- */
  const ink = 'rgba(46,40,30,0.9)';
  const inkSoft = 'rgba(46,40,30,0.68)';
  const tx = mx + mw - 58;
  vtext(g, '汴河春晓', tx, my + 34, 30, ink, 1.2, 400);
  vtext(g, POEM[0], tx - 62, my + 54, 18, inkSoft, 1.18, 300);
  vtext(g, POEM[1], tx - 96, my + 54, 18, inkSoft, 1.18, 300);
  seal(g, tx - 28, my + mh - 92, 40, '汴', 0.9);

  // 下边角的细楷
  g.font = `300 15px ${SERIF}`;
  g.fillStyle = 'rgba(58,48,34,0.62)';
  g.textAlign = 'left';
  g.textBaseline = 'top';
  g.fillText('清明 · 汴河 · 云游客 记', mx + 4, my + mh + 26);
  g.font = `300 11px ${SERIF}`;
  g.fillStyle = 'rgba(58,48,34,0.4)';
  g.fillText('ALONG THE RIVER · A STUDY IN INK', mx + 4, my + mh + 52);

  // 落款小印
  seal(g, mx + 214, my + mh + 20, 32, '河', 0.72);
  seal(g, W - mx - 42, my + mh + 20, 32, '游', 0.72);

  return c;
}
