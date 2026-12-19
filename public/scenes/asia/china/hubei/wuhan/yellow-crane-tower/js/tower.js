



/* 楼层剖面：外五层，内九层（暗层夹在相邻明层之间） */
const LEVELS = [
  { hw: 15.0, bh: 6.6, eave: 3.4, hc: 4.0, porch: true },
  { hw: 13.2, bh: 6.2, eave: 3.3, hc: 3.9, porch: true },
  { hw: 11.6, bh: 5.8, eave: 3.2, hc: 3.8, porch: true },
  { hw: 10.1, bh: 5.4, eave: 3.1, hc: 3.7, porch: true },
  { hw: 8.8, bh: 5.0, eave: 3.0, hc: 5.4, porch: false, top: true },
];

const emissiveMats = [];
const latCache = new Map();
function latticeMat(bays) {
  if (!latCache.has(bays)) {
    const map = latticeTexture().clone();
    map.repeat.set(bays / 4, 1); map.needsUpdate = true;
    const em = latticeGlowTexture().clone();
    em.repeat.set(bays / 4, 1); em.needsUpdate = true;
    const m = new THREE.MeshToonMaterial({
      map,
      emissiveMap: em,
      emissive: new THREE.Color(0xffb45a),
      emissiveIntensity: 0,
    });
    emissiveMats.push(m);
    latCache.set(bays, m);
  }
  return latCache.get(bays);
}

function wallPanels(hw, bh, bays, y) {
  const g = new THREE.Group();
  const mat = latticeMat(bays);
  const inner = box(hw * 2 - 0.25, bh, hw * 2 - 0.25, MAT.darkWood, 0, bh / 2, 0);
  g.add(inner);
  const defs = [
    [0, 0, hw + 0.01, 0],
    [0, 0, -hw - 0.01, Math.PI],
    [hw + 0.01, 0, 0, Math.PI / 2],
    [-hw - 0.01, 0, 0, -Math.PI / 2],
  ];
  for (const [x, , z, ry] of defs) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, bh), mat);
    p.position.set(x, bh / 2, z);
    p.rotation.y = ry;
    g.add(p);
  }
  return g;
}

function beamBand(hw, bh) {
  const g = new THREE.Group();
  const h = 1.25;
  const y = bh - h / 2;
  for (const [x, z, ry, w] of [
    [0, hw + 0.35, 0, hw * 2 + 1.4],
    [0, -hw - 0.35, Math.PI, hw * 2 + 1.4],
    [hw + 0.35, 0, Math.PI / 2, hw * 2 + 1.4],
    [-hw - 0.35, 0, -Math.PI / 2, hw * 2 + 1.4],
  ]) {
    const b = box(w, h, 0.3, MAT.beam, x, y, z);
    b.rotation.y = ry;
    g.add(b);
  }
  return g;
}

function bracketRingSimple(hw, bh) {
  const g = new THREE.Group();
  const y = bh - 0.02;
  for (const [x, z, ry, w] of [
    [0, hw + 0.95, 0, hw * 2 + 1.6],
    [0, -hw - 0.95, Math.PI, hw * 2 + 1.6],
    [hw + 0.95, 0, Math.PI / 2, hw * 2 + 1.6],
    [-hw - 0.95, 0, -Math.PI / 2, hw * 2 + 1.6],
  ]) {
    const band = box(w, 1.0, 0.2, MAT.bracket, x, y + 0.5, z);
    band.rotation.y = ry;
    g.add(band);
  }
  return g;
}

function makePorch(hw, bh, yFloor) {
  const g = new THREE.Group();
  const pw = hw * 0.66;          // 抱厦半宽
  const pd = 3.6;                // 出挑深度
  const ph = bh * 0.82;          // 抱厦檐口高度
  const centers = [
    [-(hw + pd / 2 - 0.35), 0, Math.PI],      // 西
    [hw + pd / 2 - 0.35, 0, 0],                // 东
    [0, -(hw + pd / 2 - 0.35), Math.PI / 2],   // 北
    [0, hw + pd / 2 - 0.35, -Math.PI / 2],     // 南
  ];
  // 抱厦楼板
  for (const [cx, cz, ry] of centers) {
    const slab = box(pd + 0.7, 0.3, pw * 2 + 0.8, MAT.red, cx, -0.16, cz);
    slab.rotation.y = ry;
    g.add(slab);
  }
  // 柱与栏杆
  for (const [cx, cz, ry] of centers) {
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);
    grp.rotation.y = ry;
    for (const zz of [-pw * 0.92, 0, pw * 0.92]) {
      grp.add(cyl(0.24, 0.26, ph, 9, MAT.column, (pd / 2 - 0.5), ph / 2, zz));
    }
    const beam = box(0.34, 0.7, pw * 2 + 1.0, MAT.beam, pd / 2 - 0.5, ph - 0.35, 0);
    grp.add(beam);
    const rail = woodRail(pw * 1.84, 0.9, 1.1);
    rail.position.set(pd / 2 - 0.45, 0.16, 0);
    rail.rotation.y = Math.PI / 2;
    grp.add(rail);
    g.add(grp);
  }
  // 抱厦屋顶（带歇山正脊）
  const roof = buildRoof({
    w: pw * 2 + 2.6, d: pd + 3.0, h: 1.65,
    topW: pw * 0.9, topD: 0, lift: 1.15, sag: 0.14, curve: 1.02,
    uSeg: 16, vSeg: 6,
  });
  for (const [cx, cz, ry] of centers) {
    const r = roof.clone();
    r.position.set(cx, ph + yFloor * 0, cz);
    r.rotation.y = ry + Math.PI / 2;
    g.add(r);
  }
  return g;
}

/* 台基：三层须弥座 + 汉白玉栏杆 + 踏跺 */
function buildPlatform() {
  const g = new THREE.Group();
  const tiers = [
    { s: 46, h: 0.9, y: -2.6 },
    { s: 42, h: 0.9, y: -1.7 },
    { s: 38.5, h: 0.8, y: -0.8 },
  ];
  for (const t of tiers) {
    g.add(box(t.s, t.h, t.s, MAT.marble, 0, t.y + t.h / 2, 0));
    // 压边线
    g.add(box(t.s + 0.5, 0.12, t.s + 0.5, MAT.stone, 0, t.y + t.h - 0.02, 0));
  }
  // 栏杆：四边留出踏跺口
  const edge = 19.25;
  const segs = [
    // [len, x, z, rotY]
    [9, -edge, -14.5, Math.PI / 2],
    [9, -edge, 14.5, Math.PI / 2],
    [15, -14.5, -edge, 0],
    [15, 14.5, -edge, 0],
    [15, -14.5, edge, 0],
    [15, 14.5, edge, 0],
    [15, edge, -14.5, Math.PI / 2],
    [15, edge, 14.5, Math.PI / 2],
  ];
  for (const [len, x, z, ry] of segs) {
    const b = balustrade(len, 1.02, 1.55);
    b.position.set(x, 0, z);
    b.rotation.y = ry;
    g.add(b);
  }
  // 西侧大踏跺
  const steps = 13, rise = 0.2, run = 0.42, wid = 20;
  for (let i = 0; i < steps; i++) {
    const top = -i * rise;
    const h = top + 2.6;
    const b = box(wid, h, run, MAT.marble, -edge - (i + 0.5) * run, top - h / 2, 0);
    g.add(b);
  }
  // 踏跺两侧垂带
  for (const s of [-1, 1]) {
    const cheek = box(0.8, 0.9, steps * run, MAT.marble, -edge - steps * run / 2, -2.2, s * (wid / 2 + 0.4));
    cheek.rotation.x = 0.42;
    g.add(cheek);
  }
  // 西侧踏跺底座，封住踏步侧面/下方可能露出的缝隙
  g.add(box(wid + 1.6, 0.3, steps * run, MAT.stone, -edge - steps * run / 2, -2.75, 0));
  // 东、南侧小踏跺
  for (const [rx, rz, ry] of [[edge, 0, -Math.PI / 2], [0, edge, 0]]) {
    const grp = new THREE.Group();
    grp.position.set(rx, 0, rz);
    grp.rotation.y = ry;
    for (let i = 0; i < 9; i++) {
      const top = -i * (2.6 / 9);
      const h = top + 2.6;
      grp.add(box(8, h, 0.4, MAT.marble, 0, top - h / 2, (i + 0.5) * 0.4));
    }
    // 小踏跺也补上两侧垂带与底座，避免低机位看到台阶侧面缺口
    for (const s of [-1, 1]) {
      const cheek = box(0.8, 0.9, 9 * 0.4, MAT.marble, s * 4.4, -2.2, (9 * 0.4) / 2);
      cheek.rotation.x = 0.42;
      grp.add(cheek);
    }
    grp.add(box(8.8, 0.3, 3.8, MAT.stone, 0, -2.75, 1.9));
    g.add(grp);
  }
  return g;
}

function buildTower() {
  const group = new THREE.Group();
  const platform = buildPlatform();
  group.add(platform);

  let y = 0;
  const levelYs = [];
  const roofs = [];

  for (let i = 0; i < LEVELS.length; i++) {
    const L = LEVELS[i];
    levelYs.push(y);
    const lvl = new THREE.Group();
    lvl.position.y = y;

    if (i > 0) {
      // 平座楼板与栏杆
      const slab = box((L.hw + 1.55) * 2, 0.3, (L.hw + 1.55) * 2, MAT.red, 0, -0.15, 0);
      lvl.add(slab);
      lvl.add(box((L.hw + 1.62) * 2, 0.12, (L.hw + 1.62) * 2, MAT.ridgeDark, 0, -0.3, 0));
      const railLen = (L.hw + 1.45) * 2;
      for (const [x, z, ry] of [[0, L.hw + 1.45, 0], [0, -L.hw - 1.45, 0], [L.hw + 1.45, 0, Math.PI / 2], [-L.hw - 1.45, 0, Math.PI / 2]]) {
        const r = woodRail(railLen, 0.95, 1.2);
        r.position.set(x, 0.02, z);
        r.rotation.y = ry;
        lvl.add(r);
      }
    }

    // 柱网、墙面、额枋、斗栱
    lvl.add(wallPanels(L.hw, L.bh, i === 0 ? 4 : 4, y));
    const cols = 16;
    for (let c = 0; c < cols; c++) {
      const t = (c / cols) * 4;
      const side = Math.floor(t), f = t - side;
      let px = 0, pz = 0;
      if (side === 0) { px = -L.hw + f * 2 * L.hw; pz = L.hw + 0.55; }
      else if (side === 1) { px = L.hw + 0.55; pz = L.hw - f * 2 * L.hw; }
      else if (side === 2) { px = L.hw - f * 2 * L.hw; pz = -L.hw - 0.55; }
      else { px = -L.hw - 0.55; pz = -L.hw + f * 2 * L.hw; }
      lvl.add(cyl(0.35, 0.37, L.bh, 10, MAT.column, px, L.bh / 2, pz));
      // 石柱础与承托斗：把柱脚、柱头从平涂红柱中读出来，强调楼层节奏。
      lvl.add(cyl(0.46, 0.5, 0.34, 10, MAT.stone, px, 0.17, pz));
      lvl.add(cyl(0.4, 0.42, 0.18, 10, MAT.gold, px, 0.4, pz));
      lvl.add(cyl(0.43, 0.4, 0.24, 10, MAT.bracket, px, L.bh - 0.16, pz));
      lvl.add(cyl(0.36, 0.4, 0.16, 10, MAT.gold, px, L.bh + 0.04, pz));
    }
    // 每层外檐下加一道连续彩画腰线，收束深色斗栱与暖金屋瓦的交界。
    const fasciaY = L.bh - 0.72;
    for (const [x, z, ry, w] of [
      [0, L.hw + 0.64, 0, L.hw * 2 + 1.05],
      [0, -L.hw - 0.64, Math.PI, L.hw * 2 + 1.05],
      [L.hw + 0.64, 0, Math.PI / 2, L.hw * 2 + 1.05],
      [-L.hw - 0.64, 0, -Math.PI / 2, L.hw * 2 + 1.05],
    ]) {
      const line = box(w, 0.22, 0.32, MAT.ridge, x, fasciaY, z);
      line.rotation.y = ry;
      lvl.add(line);
    }
    // 明确的暗色檐口线压住瓦面边缘，增强每层屋顶的横向轮廓。
    lvl.add(beamBand(L.hw, L.bh));
    lvl.add(bracketRingSimple(L.hw, L.bh));

    // 抱厦
    if (L.porch) lvl.add(makePorch(L.hw, L.bh, 0));

    // 屋顶
    let roof;
    if (L.top) {
      roof = buildPyramidRoof({
        w: (L.hw + L.eave + 0.25) * 2, h: L.hc, lift: 1.9, sag: 0.12, curve: 1.05,
        uSeg: 28, vSeg: 9,
      });
      roof.position.y = L.bh;
      lvl.add(roof);
      lvl.userData.roofTop = L.bh + L.hc + 4.1;
      // 顶层四面匾额
      const plaques = [
        ['黄鹤楼', -1, 0, -Math.PI / 2, 5.0, 1.32],
        ['楚天极目', 1, 0, Math.PI / 2, 4.4, 1.16],
        ['南维高拱', 0, 1, 0, 4.4, 1.16],
        ['北斗平临', 0, -1, Math.PI, 4.4, 1.16],
      ];
      for (const [txt, sx, sz, ry, pw, ph] of plaques) {
        const p = plaque(txt, pw, ph, { w: 900, h: 240 });
        p.position.set(sx * (L.hw + 0.08), L.bh - 1.45, sz * (L.hw + 0.08));
        p.rotation.y = ry;
        lvl.add(p);
      }
    } else {
      const next = LEVELS[i + 1];
      roof = buildRoof({
        w: (L.hw + L.eave + 0.4) * 2,
        h: L.hc,
        topW: (next.hw - 0.45) * 2,
        topD: (next.hw - 0.45) * 2,
        lift: 1.75, sag: 0.13, curve: 1.0,
        uSeg: 26, vSeg: 8,
      });
      roof.position.y = L.bh;
      lvl.add(roof);
    }
    roofs.push(roof);
    group.add(lvl);

    // 一层：门、楹联、灯笼、内景
    if (i === 0) {
      const door = new THREE.Group();
      const dark = new THREE.Mesh(
        new THREE.PlaneGeometry(5.4, 4.5),
        new THREE.MeshBasicMaterial({ color: 0x150a06 })
      );
      dark.position.set(-L.hw - 0.06, 2.3, 0);
      dark.rotation.y = -Math.PI / 2;
      door.add(dark);
      // 门扇
      for (const s of [-1, 1]) {
        const leaf = box(0.12, 3.9, 1.55, MAT.red, -L.hw - 0.1, 2.0, s * 1.45);
        leaf.rotation.y = s * 0.42;
        leaf.position.x = -L.hw - 0.35;
        leaf.position.z = s * 1.2;
        door.add(leaf);
        for (let k = 0; k < 4; k++) {
          const stud = new THREE.Mesh(new THREE.SphereGeometry(0.07, 5, 4), MAT.gold);
          stud.position.set(-L.hw - 0.42, 0.9 + k * 0.85, s * 1.2);
          door.add(stud);
        }
      }
      // 门内暖光与壁画
      const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(4.8, 3.8),
        new THREE.MeshBasicMaterial({ color: 0x2a160c })
      );
      glow.position.set(-L.hw + 0.9, 2.2, 0);
      glow.rotation.y = -Math.PI / 2;
      door.add(glow);
      const mural = new THREE.Mesh(
        new THREE.PlaneGeometry(9.4, 5.6),
        new THREE.MeshBasicMaterial({ map: muralTexture(), color: 0x8a7a62 })
      );
      mural.position.set(L.hw - 1.3, 3.2, 0);
      mural.rotation.y = -Math.PI / 2;
      door.add(mural);
      const light = new THREE.PointLight(0xffb066, 6, 26, 2);
      light.position.set(-2, 4.0, 0);
      door.add(light);
      // 楹联
      for (const [s, txt] of [[-1, '爽气西来云雾扫开天地撼'], [1, '大江东去波涛洗净古今愁']]) {
        const c = plaque(txt, 0.66, 3.9, { vertical: true, w: 280, h: 1600, bg: '#241a12' });
        c.position.set(-L.hw - 0.12, 3.1, s * 4.3);
        c.rotation.y = -Math.PI / 2;
        door.add(c);
      }
      // 一层匾额
      const p1 = plaque('黄鹤楼', 4.6, 1.24, { w: 900, h: 250 });
      p1.position.set(-L.hw - 0.1, 5.85, 0);
      p1.rotation.y = -Math.PI / 2;
      door.add(p1);
      group.add(door);

      // 灯笼
      for (const s of [-1, 1]) {
        const lan = lantern(0.4);
        lan.position.set(-L.hw - 1.9, 4.55, s * 3.1);
        group.add(lan);
      }
    }

    y += L.bh + L.hc;
  }

  // 顶部合影：收分后的宝顶
  const top = levelYs[levelYs.length - 1] + LEVELS[4].bh + LEVELS[4].hc + 4.25;
  group.userData.height = top;
  group.userData.topY = top;
  group.userData.emissiveMats = emissiveMats;

  // 合并静态网格，压低 draw call
  const collapsed = collapseGroup(group);
  collapsed.userData = group.userData;
  return collapsed;
}
