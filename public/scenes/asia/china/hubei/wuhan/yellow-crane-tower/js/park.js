




/* ------------------------------------------------------------------ *
 *  小工具
 * ------------------------------------------------------------------ */
function place(obj, x, z, ry = 0, dy = 0) {
  obj.position.set(x, heightAt(x, z) + dy, z);
  obj.rotation.y = ry;
  return obj;
}
function base(w, d, h = 1.0, mat = MAT.marble) {
  const g = new THREE.Group();
  g.add(box(w, h, d, mat, 0, h / 2, 0));
  g.add(box(w + 0.6, 0.14, d + 0.6, MAT.stone, 0, h - 0.02, 0));
  return g;
}
function plaques(text, w, h, opts) { return plaque(text, w, h, opts); }

/* ------------------------------------------------------------------ *
 *  殿宇：三开间，前廊后墙，歇山/庑殿顶
 * ------------------------------------------------------------------ */
function hall({
  w = 16, d = 11, h = 5.4, roofH = 3.2, baseH = 1.0, eave = 2.2,
  plaqueText = null, open = true, columns = 6, rail = false,
}) {
  const g = new THREE.Group();
  g.add(base(w + 2.4, d + 2.4, baseH));
  const bodyY = baseH;
  // 墙体
  const wall = box(w, h, d * 0.72, MAT.wallRed, 0, bodyY + h / 2, -d * 0.12);
  g.add(wall);
  // 前檐柱
  for (let i = 0; i < columns; i++) {
    const x = -w / 2 + 1.0 + (i * (w - 2)) / (columns - 1);
    g.add(cyl(0.26, 0.28, h, 9, MAT.column, x, bodyY + h / 2, d / 2 - 0.7));
  }
  // 门窗格心
  const lat = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 0.76, h * 0.62),
    new THREE.MeshToonMaterial({ map: MAT.lattice.map })
  );
  lat.position.set(0, bodyY + h * 0.42, -d * 0.12 + d * 0.36 + 0.02);
  g.add(lat);
  // 额枋
  const beam = box(w + 0.4, 0.75, 0.3, MAT.beam, 0, bodyY + h - 0.4, d / 2 - 0.65);
  g.add(beam);
  g.add(box(w + 0.2, 0.5, 0.24, MAT.bracket, 0, bodyY + h + 0.2, d / 2 - 0.6));
  // 屋顶
  const rw = w + eave * 2, rd = d + eave * 2;
  const roof = buildRoof({
    w: rw, d: rd, h: roofH,
    topW: Math.max(2.5, rw - rd), topD: 0,
    lift: 1.15, sag: 0.18, curve: 1.05, uSeg: 20, vSeg: 6,
  });
  roof.position.y = bodyY + h;
  g.add(roof);
  if (plaqueText) {
    const p = plaques(plaqueText, Math.min(6, w * 0.42), 1.35, { w: 900, h: 250 });
    p.position.set(0, bodyY + h - 1.35, d / 2 - 0.5);
    g.add(p);
  }
  if (rail) {
    const r = woodRail(w * 0.86, 0.9, 1.2);
    r.position.set(0, bodyY, d / 2 - 0.7);
    g.add(r);
  }
  return g;
}

/* ------------------------------------------------------------------ *
 *  亭：四角 / 八角，可重檐
 * ------------------------------------------------------------------ */
function pavilion({ s = 6.6, h = 3.5, roofH = 2.6, eave = 1.5, baseH = 0.8, doubleEave = false, plaqueText = null, hex = false, columnsMat = MAT.column }) {
  const g = new THREE.Group();
  const r = s / 2;
  g.add(base(s + 1.6, s + 1.6, baseH));
  const n = hex ? 8 : 4;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.PI / n;
    const x = Math.cos(a) * (r - 0.35), z = Math.sin(a) * (r - 0.35);
    g.add(cyl(0.2, 0.22, h, 8, columnsMat, x, baseH + h / 2, z));
  }
  g.add(box(s - 0.4, 0.46, s - 0.4, MAT.beam, 0, baseH + h - 0.25, 0));
  // 坐凳栏杆
  const rl = woodRail(s - 1.2, 0.7, 1.0);
  rl.position.y = baseH;
  g.add(rl);
  if (doubleEave) {
    const lower = buildRoof({
      w: s + eave * 2.6, d: s + eave * 2.6, h: 1.6, topW: (s - 0.4), topD: (s - 0.4),
      lift: 1.0, sag: 0.16, curve: 1.02, uSeg: 14, vSeg: 4, bells: true,
    });
    lower.position.y = baseH + h;
    g.add(lower);
    g.add(box(s - 0.8, h * 0.5, s - 0.8, MAT.wallRed, 0, baseH + h + 1.7, 0));
    const top = buildPyramidRoof({ w: s + 0.6, h: roofH * 0.9, lift: 1.2, curve: 1.1, uSeg: 16, vSeg: 5 });
    top.position.y = baseH + h + 1.7 + h * 0.5;
    g.add(top);
  } else {
    const roof = buildPyramidRoof({ w: s + eave * 2, h: roofH, lift: 1.3, sag: 0.16, curve: 1.05, uSeg: 18, vSeg: 6 });
    roof.position.y = baseH + h;
    g.add(roof);
  }
  if (plaqueText) {
    const p = plaques(plaqueText, 1.9, 0.62, { w: 500, h: 170 });
    p.position.set(0, baseH + h - 0.55, s / 2 - 0.3);
    g.add(p);
  }
  return g;
}

/* ------------------------------------------------------------------ *
 *  城门楼
 * ------------------------------------------------------------------ */
/* 门洞尽头的透景贴图：树影、石路与天光 */
let _tunnelView = null;
function tunnelViewTexture() {
  if (_tunnelView) return _tunnelView;
  _tunnelView = texture(256, 384, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#9fbccb');
    sky.addColorStop(0.34, '#c8d7c2');
    sky.addColorStop(0.55, '#93a86e');
    sky.addColorStop(0.72, '#c9b98f');
    sky.addColorStop(1, '#a89773');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    // 树影
    const r = mulberry32(313);
    for (let i = 0; i < 26; i++) {
      const x = r() * w, y = h * (0.28 + r() * 0.3), rad = 18 + r() * 34;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, `rgba(${70 + r() * 40},${100 + r() * 40},${55 + r() * 30},0.55)`);
      gr.addColorStop(1, 'rgba(80,110,60,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 6.283); g.fill();
    }
    // 石路
    g.fillStyle = 'rgba(214,201,170,0.9)';
    g.beginPath();
    g.moveTo(w * 0.33, h); g.lineTo(w * 0.44, h * 0.62);
    g.lineTo(w * 0.58, h * 0.62); g.lineTo(w * 0.69, h); g.closePath(); g.fill();
    // 天光
    const glow = g.createRadialGradient(w / 2, h * 0.42, 0, w / 2, h * 0.42, w * 0.55);
    glow.addColorStop(0, 'rgba(255,246,220,0.55)');
    glow.addColorStop(1, 'rgba(255,246,220,0)');
    g.fillStyle = glow; g.fillRect(0, 0, w, h);
  }, { wrap: THREE.ClampToEdgeWrapping });
  return _tunnelView;
}

function gate({ w = 22, h = 7, d = 9, name = '西门' }) {
  const g = new THREE.Group();
  const side = 5.0;
  const openW = w - side * 2;
  const holeH = h * 0.62;

  // 石台基：压住坡地，避免山体从墙脚穿出
  g.add(box(w + 6, 3.2, d + 6, MAT.stone, 0, -1.6, 0));
  g.add(box(w + 5.4, 0.22, d + 5.4, MAT.marble, 0, -0.11, 0));

  // 两侧墙下石座（不封住门洞）
  for (const s2 of [-1, 1]) {
    g.add(box(side + 1.4, 0.9, d + 1.6, MAT.stone, s2 * (w / 2 - side / 2), 0.45, 0));
  }
  // 门洞地面：一层低门槛
  g.add(box(openW + 1.0, 0.18, d + 0.8, MAT.stone, 0, 0.09, 0));

  // 侧墙与门楣以上墙体
  for (const s2 of [-1, 1]) g.add(box(side, h, d, MAT.wallRed, s2 * (w / 2 - side / 2), h / 2, 0));
  g.add(box(openW, h - holeH, d, MAT.wallRed, 0, (h + holeH) / 2, 0));

  // 真实通廊：石壁 + 石顶 + 石地内衬，挡住两侧坡地穿模
  {
    const lw = openW - 0.25;
    g.add(box(lw, 0.22, d + 3.8, MAT.paving, 0, 0.11, 0));
    for (const s3 of [-1, 1]) {
      g.add(box(0.34, holeH, d + 3.8, MAT.stone, s3 * (lw / 2 - 0.17), holeH / 2, 0));
    }
    g.add(box(lw, 0.3, d + 3.8, MAT.stone, 0, holeH - 0.15, 0));

  }
  // 半开的朱漆门扇
  for (const s2 of [-1, 1]) {
    const leaf = box(0.12, holeH * 0.86, 1.35, MAT.red, s2 * (openW / 2 - 0.75), holeH * 0.44, d / 2 - 0.5);
    leaf.rotation.y = s2 * 1.15;
    g.add(leaf);
    for (let kk = 0; kk < 3; kk++) {
      const stud = new THREE.Mesh(new THREE.SphereGeometry(0.06, 5, 4), MAT.gold);
      stud.position.set(s2 * (openW / 2 - 1.05), 0.8 + kk * 0.9, d / 2 - 0.3);
      g.add(stud);
    }
  }

  // 额枋与斗栱带
  g.add(box(w + 0.6, 0.7, 0.28, MAT.beam, 0, h - 0.62, d / 2 + 0.02));
  g.add(box(w + 0.8, 0.42, 0.2, MAT.bracket, 0, h - 0.12, d / 2 + 0.04));

  // 压顶
  g.add(box(w + 1.4, 0.4, d + 1.4, MAT.stone, 0, h + 0.2, 0));

  // 屋顶：收小出檐
  const roof = buildRoof({
    w: w + 3.6, d: d + 3.4, h: 2.9, topW: Math.max(3, w + 3.6 - (d + 3.4)), topD: 0,
    lift: 1.1, sag: 0.16, curve: 1.04, uSeg: 20, vSeg: 5,
  });
  roof.position.y = h + 0.4;
  g.add(roof);

  const p = plaques(name, 3.0, 0.92, { w: 700, h: 210 });
  p.position.set(0, h - 1.05, d / 2 + 0.16);
  g.add(p);
  for (const s2 of [-1, 1]) {
    const lan = lantern(0.3);
    lan.position.set(s2 * 3.0, h - 1.5, d / 2 + 0.5);
    g.add(lan);
  }
  return g;
}

/* ------------------------------------------------------------------ *
 *  牌坊（三间四柱）
 * ------------------------------------------------------------------ */
function archway({ w = 26, h = 10.6, text = '三楚一楼' } = {}) {
  const g = new THREE.Group();
  const outerX = w / 2;          // 13
  const innerX = w * 0.165;      // 4.29
  const eaveMain = h * 0.895;    // 主楼檐口（局部）
  const eaveSide = h * 0.82;     // 侧楼檐口（局部）
  const baseY = 1.6;

  // 门槛石：只铺在明间通道上，两侧敞开
  g.add(box(innerX * 2 + 1.2, 0.28, 3.6, MAT.stone, 0, 0.14, 0));
  g.add(box(innerX * 2 + 0.5, 0.1, 3.1, MAT.marble, 0, 0.32, 0));

  // 四柱：明间柱高、次间柱低，柱顶均止于各自檐口之下
  for (const x of [-outerX, outerX]) {
    const ch = eaveSide - 0.16;
    g.add(cyl(0.34, 0.38, ch, 10, MAT.column, x, baseY + ch / 2, 0));
    // 夹杆石
    g.add(box(1.35, 1.0, 1.35, MAT.stone, x, 0.5, 0));
    g.add(box(1.05, 0.3, 1.05, MAT.marble, x, 1.05, 0));
  }
  for (const x of [-innerX, innerX]) {
    const ch = eaveMain - 0.16;
    g.add(cyl(0.36, 0.4, ch, 10, MAT.column, x, baseY + ch / 2, 0));
    g.add(box(1.35, 1.0, 1.35, MAT.stone, x, 0.5, 0));
    g.add(box(1.05, 0.3, 1.05, MAT.marble, x, 1.05, 0));
  }

  // 横枋：长度按间分配，避免横穿屋面
  const midBeamY = baseY + eaveMain - 0.5;
  const sideBeamY = baseY + eaveSide - 0.45;
  g.add(box(innerX * 2 + 0.7, 0.72, 0.44, MAT.beam, 0, midBeamY, 0));
  for (const s2 of [-1, 1]) {
    const len = outerX - innerX;
    g.add(box(len + 0.7, 0.6, 0.4, MAT.beam, s2 * (outerX + innerX) / 2, sideBeamY, 0));
  }

  // 主楼顶：只覆盖明间，置于中枋之上
  const main = buildRoof({
    w: innerX * 2 + 3.4, d: 5.6, h: 2.9, topW: (innerX * 2 + 3.4) * 0.42, topD: 0,
    lift: 1.15, sag: 0.16, curve: 1.05, uSeg: 18, vSeg: 5,
  });
  main.position.y = baseY + eaveMain;
  g.add(main);

  // 两侧楼顶：低于主顶，内缘收进主顶檐下，外缘盖过边柱
  for (const s2 of [-1, 1]) {
    const side = buildRoof({
      w: 8.6, d: 5.0, h: 1.95, topW: 4.0, topD: 0,
      lift: 1.0, sag: 0.14, curve: 1.02, uSeg: 14, vSeg: 4, bells: false,
    });
    side.position.set(s2 * 10.35, baseY + eaveSide, 0);
    g.add(side);
  }

  // 匾额：悬于明间枋前
  const p = plaques(text, 5.2, 1.2, { w: 1000, h: 240 });
  p.position.set(0, baseY + eaveMain - 0.62, 0.42);
  g.add(p);

  // 边柱柱头云罐
  for (const s2 of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), MAT.gold);
    cap.position.set(s2 * outerX, baseY + eaveSide - 0.16, 0);
    g.add(cap);
  }
  return g;
}

/* ------------------------------------------------------------------ *
 *  胜像宝塔（元代白塔，覆钵式）
 * ------------------------------------------------------------------ */
function stupa() {
  const g = new THREE.Group();
  const white = new THREE.MeshToonMaterial({ color: 0xe9e4d6 });
  // 八角须弥座
  g.add(cyl(3.2, 3.5, 0.7, 8, MAT.stone, 0, 0.35, 0));
  g.add(cyl(2.8, 3.0, 0.9, 8, MAT.marble, 0, 1.15, 0));
  g.add(cyl(2.6, 2.7, 0.35, 8, MAT.stone, 0, 1.75, 0));
  // 覆钵
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.5, 20, 14), white);
  dome.scale.y = 0.86; dome.position.y = 3.7; dome.castShadow = true;
  g.add(dome);
  // 塔脖子与十三天
  g.add(cyl(0.9, 1.15, 1.0, 12, white, 0, 5.6, 0));
  let y = 6.2;
  for (let i = 0; i < 9; i++) {
    const r = 1.15 - i * 0.07;
    g.add(cyl(r, r, 0.16, 14, white, 0, y, 0));
    y += 0.24;
  }
  // 宝盖
  g.add(cyl(1.45, 1.1, 0.4, 12, white, 0, y + 0.1, 0));
  g.add(cyl(0.45, 0.75, 0.7, 10, MAT.gold, 0, y + 0.6, 0));
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), MAT.gold));
  g.children[g.children.length - 1].position.y = y + 1.05;
  g.add(cyl(0.045, 0.045, 0.7, 6, MAT.gold, 0, y + 1.6, 0));
  return g;
}

/* ------------------------------------------------------------------ *
 *  千禧钟
 * ------------------------------------------------------------------ */
function bellPavilion() {
  const g = new THREE.Group();
  g.add(base(15, 15, 1.0));
  const h = 8.2;
  for (const [x, z] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) {
    g.add(cyl(0.3, 0.34, h, 10, MAT.column, x, 1 + h / 2, z));
  }
  g.add(box(11.4, 0.7, 0.42, MAT.beam, 0, h * 0.86, 5.3));
  g.add(box(11.4, 0.7, 0.42, MAT.beam, 0, h * 0.86, -5.3));
  g.add(box(0.42, 0.7, 11.4, MAT.beam, 5.3, h * 0.86, 0));
  g.add(box(0.42, 0.7, 11.4, MAT.beam, -5.3, h * 0.86, 0));
  const roof = buildRoof({
    w: 16, d: 16, h: 4.2, topW: 5, topD: 5,
    lift: 1.4, sag: 0.18, curve: 1.05, uSeg: 20, vSeg: 6,
  });
  roof.position.y = h + 1.1;
  g.add(roof);
  // 铜钟
  const prof = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const yy = 6.6 - t * 4.4;
    const r = 0.8 + 1.5 * Math.pow(t, 2.2);
    prof.push(new THREE.Vector2(r, yy));
  }
  prof.reverse();
  const bell = new THREE.Mesh(new THREE.LatheGeometry(prof, 24), MAT.bronze);
  bell.position.y = 0.9;
  bell.castShadow = true;
  g.add(bell);
  g.add(cyl(0.16, 0.16, 2.4, 6, MAT.gold, 0, 8.6, 0));
  // 钟架
  g.add(box(4.4, 0.4, 0.4, MAT.red, 0, 9.5, 0));
  return g;
}

/* ------------------------------------------------------------------ *
 *  古铜顶（同治楼遗物）
 * ------------------------------------------------------------------ */
function bronzeFinial() {
  const g = new THREE.Group();
  g.add(base(6, 6, 0.8));
  g.add(cyl(1.2, 1.5, 1.6, 10, MAT.stone, 0, 1.8, 0));
  const prof = [];
  const add = (r, y) => prof.push(new THREE.Vector2(r, y));
  add(0, 0); add(0.7, 0.1); add(0.95, 0.7); add(0.55, 1.4); add(0.4, 1.9);
  add(0.8, 2.3); add(0.9, 2.9); add(0.45, 3.5); add(0.12, 3.8); add(0, 3.9);
  const f = new THREE.Mesh(new THREE.LatheGeometry(prof, 18), MAT.bronze);
  f.position.y = 2.6; f.castShadow = true;
  g.add(f);
  return g;
}

/* ------------------------------------------------------------------ *
 *  铜雕：黄鹤归来 / 岳飞
 * ------------------------------------------------------------------ */
function craneStatue(scale = 1) {
  const g = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.7, 0), new THREE.MeshToonMaterial({ color: 0x6f6b60 }));
  rock.scale.set(1.2, 0.55, 1.0); rock.position.y = 0.7;
  g.add(rock);
  for (const [sx, sz, ry, s] of [[-0.5, 0.3, 0.3, 1], [0.7, -0.2, -0.5, 0.85]]) {
    const c = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), MAT.bronze);
    body.scale.set(1.5, 0.9, 0.9); body.position.y = 1.9;
    c.add(body);
    // 颈
    const neck = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.6, 2.0, 0), new THREE.Vector3(0.9, 2.6, 0), new THREE.Vector3(0.95, 3.05, 0),
    ]), 8, 0.11, 6, false), MAT.bronze);
    c.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), MAT.bronze);
    head.position.set(0.98, 3.1, 0); c.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.35, 6), MAT.gold);
    beak.position.set(1.2, 3.05, 0); beak.rotation.z = -Math.PI / 2; c.add(beak);
    // 翅
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), MAT.bronze);
      w.scale.set(1.2, 0.22, 0.7); w.position.set(-0.2, 2.05, s * 0.45);
      w.rotation.z = 0.35; c.add(w);
    }
    c.position.set(sx, 0.5, sz);
    c.rotation.y = ry;
    c.scale.setScalar(s);
    g.add(c);
  }
  g.scale.setScalar(scale);
  return g;
}

function yuefeiStatue() {
  const g = new THREE.Group();
  g.add(box(6, 1.8, 6, MAT.stone, 0, 0.9, 0));
  g.add(box(4.6, 0.5, 4.6, MAT.marble, 0, 1.95, 0));
  const body = new THREE.Group();
  // 战袍
  const robe = new THREE.Mesh(new THREE.ConeGeometry(1.15, 4.2, 10), MAT.bronze);
  robe.position.y = 2.2; body.add(robe);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 2.0, 10), MAT.bronze);
  torso.position.y = 4.6; body.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.48, 10, 8), MAT.bronze);
  head.position.y = 6.0; body.add(head);
  const helm = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.7, 8), MAT.bronze);
  helm.position.y = 6.5; body.add(helm);
  // 披风
  const cape = new THREE.Mesh(new THREE.ConeGeometry(1.35, 4.4, 8, 1, true), new THREE.MeshToonMaterial({ color: 0x5a4a34, side: THREE.DoubleSide }));
  cape.position.set(0, 3.5, -0.5); cape.rotation.x = 0.1; body.add(cape);
  // 长枪
  const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 6.6, 6), MAT.bronze);
  spear.position.set(1.55, 3.4, 0.3); spear.rotation.z = 0.06; body.add(spear);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.6, 6), MAT.bronze);
  tip.position.set(1.55, 6.9, 0.3); body.add(tip);
  g.add(body);
  g.scale.setScalar(1.15);
  return g;
}

/* ------------------------------------------------------------------ *
 *  照壁 / 诗碑
 * ------------------------------------------------------------------ */
function poemTexture(title, lines) {
  return texture(1024, 640, (g, w, h) => {
    g.fillStyle = '#5b5750'; g.fillRect(0, 0, w, h);
    const r = mulberry32(4);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(${120 + r() * 40},${115 + r() * 40},${105 + r() * 30},0.15)`;
      g.fillRect(r() * w, r() * h, 2 + r() * 5, 2 + r() * 5);
    }
    g.strokeStyle = 'rgba(220,210,190,0.35)'; g.lineWidth = 8; g.strokeRect(16, 16, w - 32, h - 32);
    g.fillStyle = '#e8dcc2';
    g.textAlign = 'center'; g.textBaseline = 'top';
    g.font = '58px "Noto Serif SC","AR PL UMing CN",serif';
    g.fillText(title, w / 2, 44);
    g.font = '40px "Ma Shan Zheng","STKaiti",serif';
    const colW = 150, startX = w / 2 - (lines.length - 1) * colW / 2;
    lines.forEach((line, i) => {
      [...line].forEach((ch, j) => g.fillText(ch, startX + i * colW, 140 + j * 44));
    });
    g.fillStyle = '#b23a2c'; g.fillRect(w - 130, h - 130, 62, 62);
    g.fillStyle = '#f3e7cf'; g.font = '34px serif'; g.fillText('鹤', w - 99, h - 118);
  }, { wrap: THREE.ClampToEdgeWrapping });
}

function poemWall() {
  const g = new THREE.Group();
  g.add(base(13, 2.2, 0.8));
  const wall = box(12.4, 4.6, 1.0, MAT.stone, 0, 3.0, 0);
  g.add(wall);
  const t = poemTexture('黄鹤楼 · 崔颢', ['昔人已乘黄鹤去', '此地空余黄鹤楼', '黄鹤一去不复返', '白云千载空悠悠']);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 4.2), new THREE.MeshToonMaterial({ map: t }));
  face.position.set(0, 3.0, 0.52);
  g.add(face);
  const roof = buildRoof({ w: 13.6, d: 3.2, h: 1.2, topW: 8, topD: 0, lift: 0.7, curve: 1.02, uSeg: 10, vSeg: 3, bells: false });
  roof.position.y = 5.3;
  g.add(roof);
  return g;
}

/* ------------------------------------------------------------------ *
 *  诗碑廊
 * ------------------------------------------------------------------ */
function steleCorridor(length = 34) {
  const g = new THREE.Group();
  g.add(box(length + 6, 5.2, 10.0, MAT.stone, 0, -2.6, 0));
  g.add(box(length + 5.4, 0.3, 9.4, MAT.marble, 0, 0.15, 0));
  g.add(base(length + 3, 6.4, 0.8));
  const n = Math.round(length / 3.4);
  for (let i = 0; i <= n; i++) {
    const x = -length / 2 + (i * length) / n;
    for (const z of [-2.2, 2.2]) g.add(cyl(0.18, 0.2, 3.2, 8, MAT.column, x, 2.4, z));
    // 石碑
    const st = box(1.25, 1.9, 0.24, MAT.marble, x, 1.9, -1.6);
    g.add(st);
  }
  const roof = buildRoof({ w: length + 3, d: 6.4, h: 1.8, topW: length - 2, topD: 0, lift: 0.8, curve: 1.05, uSeg: 24, vSeg: 4, bells: false });
  roof.position.y = 4.0;
  g.add(roof);
  const beam = box(length, 0.4, 0.3, MAT.beam, 0, 3.6, 2.2);
  g.add(beam);
  return g;
}

/* ------------------------------------------------------------------ *
 *  鹅池
 * ------------------------------------------------------------------ */
function goosePond() {
  const g = new THREE.Group();
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(9, 40),
    new THREE.MeshToonMaterial({ color: 0x5f9aa2, transparent: true, opacity: 0.9 })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.12;
  g.add(water);
  // 石岸
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const r = 9.2 + Math.sin(i * 1.7) * 0.3;
    const s = 1.3 + (i % 3) * 0.4;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), new THREE.MeshToonMaterial({ color: 0x8d887b }));
    rock.position.set(Math.cos(a) * r, 0.3, Math.sin(a) * r);
    rock.scale.y = 0.6; rock.rotation.y = a;
    g.add(rock);
  }
  // 白鹅
  for (const [x, z, ry] of [[-2, 1, 0.6], [2.4, -1.6, -1.1]]) {
    const goose = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), new THREE.MeshToonMaterial({ color: 0xf2efe6 }));
    body.scale.set(1.5, 0.9, 0.95); body.position.y = 0.75; goose.add(body);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 1.1, 8), new THREE.MeshToonMaterial({ color: 0xf2efe6 }));
    neck.position.set(0.65, 1.35, 0); neck.rotation.z = 0.35; goose.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshToonMaterial({ color: 0xf2efe6 }));
    head.position.set(0.9, 1.85, 0); goose.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 6), new THREE.MeshToonMaterial({ color: 0xe08a2a }));
    beak.position.set(1.16, 1.83, 0); beak.rotation.z = -Math.PI / 2; goose.add(beak);
    goose.position.set(x, 0.1, z);
    goose.rotation.y = ry;
    g.add(goose);
  }
  // 曲桥
  const bridge = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    bridge.add(box(1.4, 0.16, 2.4, MAT.stone, (i - 3) * 1.4, 0.55, 0));
  }
  bridge.rotation.y = 0.6;
  bridge.position.set(4.5, 0, 5.5);
  g.add(bridge);
  return g;
}

/* ------------------------------------------------------------------ *
 *  白云阁（三层重檐）
 * ------------------------------------------------------------------ */
function baiyunPavilion() {
  const g = new THREE.Group();
  g.add(base(26, 26, 1.4));
  let y = 1.4;
  const widths = [15, 12.4, 10.0];
  for (let i = 0; i < 3; i++) {
    const w = widths[i];
    const h = 5.0 - i * 0.3;
    g.add(box(w, h, w, MAT.wallRed, 0, y + h / 2, 0));
    // 四角与前后檐柱
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        g.add(cyl(0.24, 0.26, h, 8, MAT.column, sx * (w / 2 + 0.35), y + h / 2, sz * (w / 2 + 0.35)));
      }
    }
    for (let k = 0; k < 4; k++) {
      const xx = -w / 2 + 1.2 + (k * (w - 2.4)) / 3;
      g.add(cyl(0.2, 0.22, h, 8, MAT.column, xx, y + h / 2, w / 2 + 0.3));
      g.add(cyl(0.2, 0.22, h, 8, MAT.column, xx, y + h / 2, -w / 2 - 0.3));
    }
    // 隔扇窗
    const latMat = new THREE.MeshToonMaterial({ map: MAT.lattice.map });
    for (const [px, pz, ry] of [[0, w / 2 + 0.02, 0], [0, -w / 2 - 0.02, Math.PI], [w / 2 + 0.02, 0, Math.PI / 2], [-w / 2 - 0.02, 0, -Math.PI / 2]]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.68, h * 0.56), latMat);
      p.position.set(px, y + h * 0.44, pz);
      p.rotation.y = ry;
      g.add(p);
    }
    // 额枋与回廊栏杆
    for (const [px, pz, ry, len] of [[0, w / 2 + 0.35, 0, w + 0.7], [0, -w / 2 - 0.35, Math.PI, w + 0.7], [w / 2 + 0.35, 0, Math.PI / 2, w + 0.7], [-w / 2 - 0.35, 0, -Math.PI / 2, w + 0.7]]) {
      const b = box(len, 0.62, 0.26, MAT.beam, px, y + h - 0.4, pz);
      b.rotation.y = ry;
      g.add(b);
    }
    if (i > 0) {
      for (const [px, pz, ry, len] of [[0, w / 2 + 1.1, 0, w + 2.2], [0, -w / 2 - 1.1, Math.PI, w + 2.2], [w / 2 + 1.1, 0, Math.PI / 2, w + 2.2], [-w / 2 - 1.1, 0, -Math.PI / 2, w + 2.2]]) {
        const r = woodRail(len, 0.9, 1.2);
        r.position.set(px, y + 0.05, pz);
        r.rotation.y = ry;
        g.add(r);
      }
    }
    const r = buildRoof({
      w: w + 5.2, d: w + 5.2, h: 2.6, topW: (i < 2 ? widths[i + 1] : 0), topD: (i < 2 ? widths[i + 1] : 0),
      lift: 1.35, curve: 1.05, uSeg: 20, vSeg: 5,
    });
    r.position.y = y + h;
    g.add(r);
    y += h + 2.3;
  }
  const p = plaque('白云阁', 4.6, 1.25, { w: 900, h: 250 });
  p.position.set(0, 5.2, 7.6);
  g.add(p);
  return g;
}

/* ------------------------------------------------------------------ *
 *  落梅轩（庭院 + 戏台）
 * ------------------------------------------------------------------ */
function luomeiHall() {
  const g = new THREE.Group();
  const main = hall({ w: 20, d: 12, h: 6.0, roofH: 3.4, plaqueText: '落梅轩', columns: 8, rail: true });
  g.add(main);
  const wing1 = hall({ w: 12, d: 7, h: 4.4, roofH: 2.6, baseH: 0.8, plaqueText: null, columns: 4 });
  wing1.position.set(-16, 0, 8);
  wing1.rotation.y = Math.PI / 2;
  g.add(wing1);
  const wing2 = wing1.clone();
  wing2.position.set(16, 0, 8);
  wing2.rotation.y = -Math.PI / 2;
  g.add(wing2);
  // 院墙与月洞门
  const wall = box(34, 2.6, 0.5, new THREE.MeshToonMaterial({ color: 0xdfd3ba }), 0, 1.3, 16);
  g.add(wall);
  const gateRoof = buildRoof({ w: 8, d: 3.4, h: 1.6, topW: 4, topD: 0, lift: 0.8, curve: 1.02, uSeg: 8, vSeg: 3, bells: false });
  gateRoof.position.set(0, 4.2, 16);
  g.add(gateRoof);
  g.add(box(2.6, 4.0, 1.6, MAT.wallRed, 0, 2.0, 16));
  return g;
}

/* ------------------------------------------------------------------ *
 *  南楼（两层楼阁）
 * ------------------------------------------------------------------ */
function nanLou() {
  const g = new THREE.Group();
  g.add(base(18, 14, 1.2));
  const w = 13, h = 5.0;
  g.add(box(w, h, 10, MAT.wallRed, 0, 1.2 + h / 2, 0));
  g.add(woodRail(w + 1.6, 0.9, 1.2));
  const r1 = buildRoof({ w: w + 4.6, d: 14.6, h: 2.2, topW: w - 3, topD: 0, lift: 1.15, curve: 1.05, uSeg: 16, vSeg: 4 });
  r1.position.y = 1.2 + h;
  g.add(r1);
  g.add(box(w - 2, 4.4, 8.6, MAT.wallRed, 0, 1.2 + h + 2.2 + 2.2, 0));
  const r2 = buildRoof({ w: w + 1.6, d: 11, h: 2.9, topW: 0, topD: 0, lift: 1.25, curve: 1.05, uSeg: 16, vSeg: 5 });
  r2.position.y = 1.2 + h + 2.2 + 4.4;
  g.add(r2);
  const p = plaque('南楼', 3.2, 0.95, { w: 700, h: 220 });
  p.position.set(0, 5.6, 5.1);
  g.add(p);
  return g;
}

/* ------------------------------------------------------------------ *
 *  洞天别境（月洞门 + 太湖石）
 * ------------------------------------------------------------------ */
function rockGate() {
  const g = new THREE.Group();
  const wall = box(14, 4.2, 1.2, new THREE.MeshToonMaterial({ color: 0xded2ba }), 0, 2.1, 0);
  g.add(wall);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(2.1, 24), new THREE.MeshBasicMaterial({ color: 0x2a1a10 }));
  hole.position.set(0, 2.1, 0.62);
  g.add(hole);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.16, 8, 30), MAT.stone);
  ring.position.set(0, 2.1, 0.62);
  g.add(ring);
  // 太湖石
  for (const [x, s] of [[-5.5, 1.6], [5.8, 2.0], [3.4, 1.1]]) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 1), new THREE.MeshToonMaterial({ color: 0x8a857a }));
    rock.position.set(x, s * 0.55, 1.6);
    rock.scale.set(0.8, 1.5, 0.8);
    g.add(rock);
  }
  return g;
}

/* ------------------------------------------------------------------ *
 *  抱冰堂
 * ------------------------------------------------------------------ */
function baobingHall() {
  const g = new THREE.Group();
  const h = hall({ w: 22, d: 13, h: 6.2, roofH: 3.6, plaqueText: '抱冰堂', columns: 8, rail: true });
  g.add(h);
  return g;
}

/* ------------------------------------------------------------------ *
 *  景区路网
 * ------------------------------------------------------------------ */
const PATH_DEFS = [
  // 西门 → 牌坊 → 广场
  [[-150, 8], [-146, 8], [-141, 12], [-137, 16], [-130, 16], [-124, 11], [-116, 0], [-100, 0], [-78, 0], [-58, 0]],
  // 广场 → 东侧山脊
  [[-40, 6], [-16, 12], [12, 16], [34, 8], [46, 2], [58, 0], [72, 4], [100, 10], [118, 8], [140, -4], [168, -8], [190, -20], [216, -30], [232, -50]],
  // 广场 → 南线
  [[-38, 18], [-10, 30], [20, 36], [48, 40], [70, 34], [92, 38], [118, 62], [140, 78], [164, 92], [186, 108], [212, 118], [230, 106], [232, 84]],
  // 南门 → 诗碑廊
  [[118, 172], [126, 154], [138, 140], [146, 136], [168, 120], [186, 114]],
  // 东门 → 岳飞像 → 白云阁
  [[450, 62], [420, 42], [392, 22], [366, 8], [340, -2], [320, 2], [302, 10], [288, -18], [268, -32], [238, -30]],
  // 东门 → 落梅轩
  [[450, 62], [416, 74], [390, 82], [362, 78], [336, 72], [312, 82], [290, 92], [274, 108]],
  // 西门 → 胜像宝塔 → 南麓
  [[-150, 8], [-146, 26], [-136, 34], [-126, 46], [-120, 66], [-118, 90], [-120, 112], [-118, 128]],
  // 北线观景
  [[-40, -14], [-16, -26], [10, -36], [36, -42], [62, -36], [86, -26], [112, -22], [134, -20], [138, -24]],
];

function distanceToPaths(x, z) {
  let best = 1e9;
  for (const def of PATH_DEFS) {
    for (let i = 0; i < def.length - 1; i++) {
      const [x1, z1] = def[i], [x2, z2] = def[i + 1];
      const dx = x2 - x1, dz = z2 - z1;
      const l2 = dx * dx + dz * dz || 1;
      const t = clamp(((x - x1) * dx + (z - z1) * dz) / l2, 0, 1);
      const d = Math.hypot(x - (x1 + dx * t), z - (z1 + dz * t));
      if (d < best) best = d;
    }
  }
  return best;
}

function buildPaths() {
  const group = new THREE.Group();
  const mat = new THREE.MeshToonMaterial({ map: MAT.paving.map, color: 0xd6cdb8 });
  for (const def of PATH_DEFS) {
    const pts = [];
    for (let i = 0; i < def.length; i++) {
      // 在折线间插值
      const [x, z] = def[i];
      pts.push(new THREE.Vector3(x, heightAt(x, z) + 0.16, z));
      if (i < def.length - 1) {
        const [nx, nz] = def[i + 1];
        const mid = new THREE.Vector3((x + nx) / 2, 0, (z + nz) / 2);
        mid.y = heightAt(mid.x, mid.z) + 0.16;
        pts.push(mid);
      }
    }
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.3);
    const samples = curve.getSpacedPoints(Math.max(8, Math.round(curve.getLength() / 5)));
    const geo = ribbonFromPoints(samples, 6.2, { yOffset: 0.1, uvScale: 0.09, drape: (x, z) => heightAt(x, z) });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

/* ------------------------------------------------------------------ *
 *  主楼前广场、圆池
 * ------------------------------------------------------------------ */
function buildPlaza() {
  const g = new THREE.Group();
  const y = 57.0;
  // 大广场
  const paving = MAT.paving.map.clone();
  paving.repeat.set(14, 9); paving.needsUpdate = true;
  const p = new THREE.Mesh(new THREE.PlaneGeometry(96, 58), new THREE.MeshToonMaterial({ map: paving, color: 0xded5c0 }));
  p.rotation.x = -Math.PI / 2;
  p.position.set(-52, y + 0.05, 0);
  p.receiveShadow = true;
  g.add(p);
  // 广场边界石
  for (const s of [-1, 1]) {
    g.add(box(96, 0.28, 0.6, MAT.stone, -52, y + 0.1, s * 29));
  }
  // 圆池
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(9, 9.4, 1.0, 40), MAT.marble);
  pool.position.set(-52, y + 0.3, 0);
  pool.receiveShadow = true;
  g.add(pool);
  const water = new THREE.Mesh(new THREE.CircleGeometry(8.2, 40), new THREE.MeshToonMaterial({ color: 0x6fa3a8 }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(-52, y + 0.77, 0);
  g.add(water);
  // 花坛
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 0), new THREE.MeshToonMaterial({ color: i % 2 ? 0x5f8a3f : 0x7aa34c }));
    bush.position.set(-52 + Math.cos(a) * 7.6, y + 1.2, Math.sin(a) * 7.6);
    bush.scale.y = 0.8;
    g.add(bush);
  }
  // 铜雕
  const stat = craneStatue(1.5);
  stat.position.set(-52, y + 1.0, 0);
  g.add(stat);

  // 广场石栏（西缘与南北缘，留出中轴）
  for (const [len, x, z, ry] of [
    [22, -100, -18, Math.PI / 2], [22, -100, 18, Math.PI / 2],
    [30, -76, -29, 0], [30, -76, 29, 0],
    [24, -22, -29, 0], [24, -22, 29, 0],
  ]) {
    const b = balustrade(len, 0.98, 1.6);
    b.position.set(x, y, z);
    b.rotation.y = ry;
    g.add(b);
  }
  // 花坛
  for (const [bx, bz, bw, bd] of [[-20, -22, 14, 4.4], [-86, -20, 8, 4], [-86, 20, 8, 4]]) {
    g.add(box(bw, 0.55, bd, MAT.stone, bx, y + 0.3, bz));
    g.add(box(bw - 0.8, 0.5, bd - 0.8, new THREE.MeshToonMaterial({ color: 0x4e7a3c }), bx, y + 0.72, bz));
    for (let i = 0; i < 4; i++) {
      const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.8, 0), new THREE.MeshToonMaterial({ color: i % 2 ? 0x5d8a3e : 0x7aa04c }));
      bush.position.set(bx - bw / 2 + 1.6 + i * (bw - 3.2) / 3, y + 1.25, bz);
      bush.scale.y = 0.85;
      g.add(bush);
    }
  }
  // 石凳
  for (const [sx, sz] of [[-32, -26], [-32, 26], [-70, -26], [-70, 26]]) {
    const bench = new THREE.Group();
    bench.add(box(3.2, 0.24, 0.8, MAT.stone, 0, 0.55, 0));
    for (const s of [-1, 1]) bench.add(box(0.3, 0.55, 0.7, MAT.stone, s * 1.3, 0.28, 0));
    bench.position.set(sx, y, sz);
    g.add(bench);
  }
  return g;
}

/* ------------------------------------------------------------------ *
 *  汇总景区
 * ------------------------------------------------------------------ */

/* 景区围墙：白墙灰瓦，沿地形起伏，三门外留口 */
function buildParkWall() {
  const g = new THREE.Group();
  const poly = [[-198, -132], [712, -132], [758, 52], [704, 196], [252, 206], [-58, 192], [-198, 118]];
  const gates = [[-150, 8], [118, 172], [450, 62], [-116, 0]];
  const wallMat = new THREE.MeshToonMaterial({ color: 0xf2e8d2 });
  const capMat = new THREE.MeshToonMaterial({ color: 0x5d5a53 });
  for (let i = 0; i < poly.length; i++) {
    const [x1, z1] = poly[i], [x2, z2] = poly[(i + 1) % poly.length];
    const len = Math.hypot(x2 - x1, z2 - z1);
    const n = Math.max(2, Math.ceil(len / 6));
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const mx = x1 + (x2 - x1) * t, mz = z1 + (z2 - z1) * t;
      if (gates.some(([gx, gz]) => Math.hypot(mx - gx, mz - gz) < 15)) continue;
      const y = heightAt(mx, mz);
      const ry = Math.atan2(-(z2 - z1), x2 - x1);
      const w = box(len / n + 0.2, 3.0, 0.55, wallMat, mx, y + 0.8, mz);
      w.rotation.y = ry;
      g.add(w);
      const cap = box(len / n + 0.4, 0.3, 1.0, capMat, mx, y + 2.45, mz);
      cap.rotation.y = ry;
      g.add(cap);
    }
  }
  return g;
}
function buildPark() {
  const group = new THREE.Group();
  const add = (o, x, z, ry = 0, dy = 0) => { place(o, x, z, ry, dy); group.add(o); return o; };

  // 西门轴线
  add(gate({ w: 22, h: 7, d: 9, name: '西门' }), -150, 8, -Math.PI / 2, 0.35);
  add(archway({ w: 26, h: 10.6, text: '三楚一楼' }), -116, 0, -Math.PI / 2);
  add(stupa(), -132, 34, 0, 0.2);
  group.add(box(22, 0.3, 26, MAT.paving, -136, heightAt(-136, 8) + 0.12, 8));
  // 西门内前庭：铺地 + 挡土墙 + 北侧登楼石阶
  {
    const base = 40.45, cz = 8;
    group.add(box(15, 0.3, 13.6, MAT.paving, -138.2, base + 0.15, cz));
    // 挡土墙
    group.add(box(0.9, 2.5, 13.6, MAT.stone, -131.4, base + 1.25, cz));
    group.add(box(1.2, 0.45, 13.8, MAT.marble, -131.4, base + 2.5, cz));
    // 墙顶石栏
    const br = balustrade(13.2, 0.95, 1.35);
    br.position.set(-131.4, base + 2.55, cz);
    br.rotation.y = Math.PI / 2;
    group.add(br);
    // 石灯
    const sl = stoneLamp();
    sl.position.set(-140.5, heightAt(-140.5, 11.6) + 0.05, 11.6);
    group.add(sl);

    // 照壁：正对门洞，题“黄鹤归来”
    const ying = new THREE.Group();
    const yingStone = new THREE.MeshToonMaterial({ color: 0x9d968a });
    ying.add(box(5.6, 0.4, 1.2, MAT.stone, 0, 0.2, 0));
    ying.add(box(5.2, 2.4, 0.45, yingStone, 0, 1.6, 0));
    ying.add(box(5.6, 0.2, 0.8, MAT.marble, 0, 2.9, 0));
    const yr = buildRoof({ w: 6.6, d: 2.2, h: 0.9, topW: 4.0, topD: 0, lift: 0.65, sag: 0.1, curve: 1.02, uSeg: 10, vSeg: 3, bells: false, beasts: false });
    yr.position.y = 3.0;
    ying.add(yr);
    const yp = plaque('黄鹤归来', 3.4, 0.9, { w: 900, h: 230 });
    yp.position.set(0, 1.7, 0.29);
    ying.add(yp);
    ying.position.set(-134.4, heightAt(-134.4, 8), 8);
    ying.rotation.y = -Math.PI / 2;
    group.add(ying);

    // 北侧石阶（9 级，接牌坊台地）
    for (let i2 = 0; i2 < 9; i2++) {
      const h = (i2 + 1) * 0.33;
      group.add(box(0.95, h, 4.6, MAT.paving, -139 + 2.2 - i2 * 0.95, base + h / 2, cz + 7.4));
    }
  }

  add(pavilion({ s: 7.2, h: 3.6, roofH: 2.6, doubleEave: true, plaqueText: '揽虹亭' }), -80, -30);
  add(pavilion({ s: 7.2, h: 3.6, roofH: 2.6, doubleEave: true, plaqueText: '瞰川亭' }), -80, 30);
  add(pavilion({ s: 5.4, h: 3.0, roofH: 2.1, plaqueText: '西爽亭' }), -128, -22);

  // 中轴
  add(bellPavilion(), 52, -10);
  add(bronzeFinial(), 92, 20);
  add(pavilion({ s: 5.6, h: 3.1, roofH: 2.2, plaqueText: '搁笔亭' }), 118, 34);
  add(poemWall(), 76, 22, -0.2);
  add(hall({ w: 14, d: 9, h: 4.6, roofH: 2.8, plaqueText: '奇石馆', columns: 5 }), 30, 52, 0.5);

  // 东区
  add(pavilion({ s: 6.2, h: 3.4, roofH: 2.4, hex: true, plaqueText: '毛泽东词亭' }), 150, -12);
  add(nanLou(), 178, 26, -0.18);
  add(baiyunPavilion(), 252, -42, 0.1);
  add(yuefeiStatue(), 306, -6, 0.4, 0.2);
  add(archway({ w: 18, h: 9, text: '四季牌坊' }), 338, -62, 0.9);
  add(pavilion({ s: 5.2, h: 3.0, roofH: 2.0, plaqueText: '岳飞亭' }), 282, -26);

  // 南门前完整台地：铺装必须覆盖门体两侧与进场方向，边缘顺接地形
  {
    const sx = 118, sz = 172, sy = heightAt(sx, sz);
    const forecourtGeo = new THREE.PlaneGeometry(78, 64, 12, 10);
    const forecourtPos = forecourtGeo.attributes.position;
    for (let i = 0; i < forecourtPos.count; i++) {
      const lx = forecourtPos.getX(i), lz = forecourtPos.getY(i);
      const x = sx + lx, z = sz + 11 + lz;
      const edge = Math.max(Math.abs(lx) / 39, Math.abs(lz) / 32);
      const blend = smoothstep(.72, 1, edge);
      forecourtPos.setZ(i, lerp(sy + 0.06, heightAt(x, z) + 0.06, blend));
    }
    forecourtGeo.computeVertexNormals();
    const forecourt = new THREE.Mesh(forecourtGeo, MAT.paving);
    forecourt.rotation.x = -Math.PI / 2;
    forecourt.position.set(sx, 0, sz + 11);
    forecourt.receiveShadow = true;
    group.add(forecourt);
    for (const side of [-1, 1]) {
      group.add(box(0.55, 0.34, 64, MAT.stone, sx + side * 38.5, sy + 0.18, sz + 11));
    }
    group.add(box(78, 0.34, 0.55, MAT.stone, sx, sy + 0.18, sz - 21));
    // 从南门向南延伸的三段低台阶，给高差一个明确的落地关系。
    for (let i = 0; i < 6; i++) {
      const depth = 1.15, rise = 0.22;
      const y = sy - (i + 1) * rise;
      group.add(box(38 + i * 2.2, rise, depth, MAT.marble, sx, y + rise / 2, sz + 32 + i * depth));
    }
  }

  // 南区
  add(luomeiHall(), 256, 96, -0.5);
  add(goosePond(), 196, 120);
  add(steleCorridor(32), 152, 116, 0.18, 0.2);
  add(gate({ w: 20, h: 6.6, d: 8.6, name: '南门' }), 118, 172, 0.06, 0.35);
  add(rockGate(), -120, 118, 0.25);
  add(hall({ w: 13, d: 8, h: 4.4, roofH: 2.6, plaqueText: '黄鹤楼咖啡馆', columns: 4 }), 96, 150, 0.4);

  // 东门
  add(gate({ w: 24, h: 7.4, d: 9.4, name: '东门' }), 450, 62, Math.PI / 2, 0.35);
  add(hall({ w: 18, d: 10, h: 4.8, roofH: 2.8, plaqueText: '游客服务中心', columns: 6 }), 430, 92, -0.35);

  // 东端
  add(baobingHall(), 620, -20, 0.2);

  // 景区围墙
  group.add(buildParkWall());
  add(pavilion({ s: 6.0, h: 3.2, roofH: 2.3, plaqueText: '紫竹苑' }), 60, 92, 0.3);

  return group;
}
