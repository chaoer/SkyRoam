


/* ================================================================== *
 *  材质
 * ================================================================== */
function toon(map, color = 0xffffff, extra = {}) {
  return new THREE.MeshToonMaterial({ map, color, ...extra });
}

const MAT = {
  get roof() {
    if (!this._roof) {
      const t = tileTexture().clone(); t.repeat.set(1, 1); t.needsUpdate = true;
      this._roof = toon(t, 0xf1d7a8, { side: THREE.DoubleSide });
    }
    return this._roof;
  },
  get roofUnder() {
    if (!this._roofU) {
      const t = soffitTexture().clone(); t.repeat.set(3, 2); t.needsUpdate = true;
      this._roofU = toon(t, 0x9a7458, { side: THREE.DoubleSide });
    }
    return this._roofU;
  },
  get eave() {
    if (!this._eave) {
      const t = eaveTexture().clone(); t.repeat.set(1, 1); t.needsUpdate = true;
      this._eave = toon(t, 0xf2d6a0);
    }
    return this._eave;
  },
  get ridge() {
    return this._ridge || (this._ridge = toon(null, 0x8f4d18));
  },
  get ridgeDark() {
    return this._ridgeD || (this._ridgeD = toon(null, 0x8a4a12));
  },
  get roofSeam() {
    return this._roofSeam || (this._roofSeam = toon(null, 0xb99a6d));
  },
  get red() {
    return this._red || (this._red = toon(lacquerTexture(), 0xffffff));
  },
  get column() {
    return this._col || (this._col = toon(null, 0xa53226));
  },
  get beam() {
    return this._beam || (this._beam = toon(beamTexture(), 0xffffff));
  },
  get bracket() {
    return this._br || (this._br = toon(bracketTexture(), 0xffffff));
  },
  get lattice() {
    return this._lat || (this._lat = toon(latticeTexture(), 0xffffff));
  },
  get latticeGlow() {
    if (!this._latG) {
      const g = latticeTexture().clone();
      const e = require_glow();
      this._latG = new THREE.MeshToonMaterial({
        map: g, emissiveMap: e, emissive: new THREE.Color(0xffb45a), emissiveIntensity: 0,
      });
    }
    return this._latG;
  },
  get marble() {
    return this._marble || (this._marble = toon(marbleTexture(), 0xffffff));
  },
  get stone() {
    return this._stone || (this._stone = toon(stoneTexture(), 0xffffff));
  },
  get paving() {
    return this._paving || (this._paving = toon(pavingTexture(), 0xffffff));
  },
  get railing() {
    return this._rail || (this._rail = toon(railingTexture(), 0xffffff));
  },
  get wall() {
    return this._wall || (this._wall = toon(null, 0xe9ddc4));
  },
  get wallRed() {
    return this._wallR || (this._wallR = toon(null, 0x9a3327));
  },
  get gold() {
    return this._gold || (this._gold = new THREE.MeshStandardMaterial({
      color: 0xc99a44, metalness: 0.55, roughness: 0.38, emissive: 0x2a1c06,
    }));
  },
  get bronze() {
    return this._bronze || (this._bronze = new THREE.MeshStandardMaterial({
      color: 0x5c4a33, metalness: 0.7, roughness: 0.45, emissive: 0x0d0904,
    }));
  },
  get darkWood() {
    return this._dw || (this._dw = toon(null, 0x3a1a12));
  },
  get green() {
    return this._gn || (this._gn = toon(null, 0x2f6a5a));
  },
};

let _glowTex = null;
function require_glow() {
  if (!_glowTex) {
    // 与 latticeGlowTexture 同尺寸的发光遮罩：仅在格心区域点亮
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512);
    const bays = 4, bw = 512 / bays;
    for (let i = 0; i < bays; i++) {
      const x = i * bw;
      const grd = g.createLinearGradient(0, 512 * 0.10, 0, 512 * 0.68);
      grd.addColorStop(0, '#ffd9a0'); grd.addColorStop(1, '#c07834');
      g.fillStyle = grd;
      g.fillRect(x + 18, 512 * 0.10, bw - 36, 512 * 0.58);
    }
    _glowTex = new THREE.CanvasTexture(c);
    _glowTex.colorSpace = THREE.SRGBColorSpace;
  }
  return _glowTex;
}

const MARBLE = 0xffffff;

/* ================================================================== *
 *  曲面屋顶：庑殿 / 歇山 / 攒尖
 *  w,d  檐口总宽深；h 屋面举高；ridge 正脊长度（0 为攒尖）
 *  lift 翼角起翘；sag 檐口下凹
 * ================================================================== */
function faceGeometry(w, d, topW, topD, h, { lift = 1.0, sag = 0.22, curve = 1.5, uSeg = 20, vSeg = 9, along = 'x' }) {
  const pos = [], uv = [], idx = [];
  const hw = w / 2, hd = d / 2, tw = Math.max(0, topW) / 2, td = Math.max(0, topD) / 2;
  for (let j = 0; j <= vSeg; j++) {
    const v = j / vSeg;
    const a = along === 'x' ? lerp(hw, tw, v) : lerp(hd, td, v);
    const across = along === 'x' ? lerp(hd, td, v) : lerp(hw, tw, v);
    for (let i = 0; i <= uSeg; i++) {
      const u = (i / uSeg) * 2 - 1; // -1..1
      const uc = Math.pow(Math.abs(u), 6);
      let x, z;
      if (along === 'x') { x = a * u; z = across; }
      else { z = a * u; x = across; }
      // 翼角外扩
      const flare = 1 + 0.055 * uc * Math.pow(1 - v, 2.2);
      x *= flare; z *= flare;
      let y = h * Math.pow(v, curve);
      y += lift * uc * Math.pow(1 - v, 2.8);
      y -= sag * (1 - uc) * Math.pow(1 - v, 3.2);
      pos.push(x, y, z);
      uv.push((u * 0.5 + 0.5) * (along === 'x' ? w : d) / 5.0, (1 - v) * Math.max(h, 1.2) / 2.4);
    }
  }
  for (let j = 0; j < vSeg; j++) {
    for (let i = 0; i < uSeg; i++) {
      const a = j * (uSeg + 1) + i;
      const b = a + 1, c = a + uSeg + 1, e = c + 1;
      idx.push(a, c, b, b, c, e);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * 生成一座曲面屋顶（庑殿 / 歇山 / 腰檐 / 攒尖）。
 * w,d      檐口总宽、总深
 * h        屋面举高
 * topW,topD 顶部收口尺寸（全宽）；都为 0 即攒尖，topD=0 且 topW>0 即带正脊的庑殿
 * 返回 Group，檐口位于 y=0，顶部位于 y=h
 */
function buildRoof({
  w, d = w, h = 2.0, topW = 0, topD = 0, lift = 1.15, sag = 0.22, curve = 1.5,
  mats = MAT, bells = true, beasts = true, under = true, tileCourses = true, uSeg = 22, vSeg = 9,
}) {
  const group = new THREE.Group();
  const halfW = w / 2, halfD = d / 2;
  const tw = topW / 2, td = topD / 2;

  // 四个坡面（双面渲染，避免绕序问题）
  const front = faceGeometry(w, d, topW, topD, h, { lift, sag, curve, along: 'x', uSeg, vSeg });
  const back = faceGeometry(w, d, topW, topD, h, { lift, sag, curve, along: 'x', uSeg, vSeg });
  back.scale(1, 1, -1); back.setIndex(back.index.clone());
  const side = faceGeometry(w, d, topW, topD, h, { lift, sag, curve, along: 'z', uSeg, vSeg });
  const side2 = side.clone(); side2.scale(-1, 1, 1); side2.setIndex(side2.index.clone());

  for (const fg of [front, back, side, side2]) {
    const mesh = new THREE.Mesh(fg, mats.roof);
    mesh.castShadow = true; mesh.receiveShadow = true;
    group.add(mesh);
    if (under) {
      const u = new THREE.Mesh(fg, mats.roofUnder);
      u.position.y = -0.09;
      group.add(u);
    }
  }

  // Four roof planes: meridional tile courses are subtle raised lines, merged into one mesh per roof.
  if (tileCourses) {
    const pos = [], idx = [];
    const rows = 6, across = 32;
    const pointOnRoof = (side, u, v) => {
      const a = side < 2 ? lerp(halfW, tw, v) : lerp(halfD, td, v);
      const b = side < 2 ? lerp(halfD, td, v) : lerp(halfW, tw, v);
      const uc = Math.pow(Math.abs(u), 6);
      const flare = 1 + 0.055 * uc * Math.pow(1 - v, 2.2);
      const x = side < 2 ? a * u * flare : (side === 2 ? b : -b) * flare;
      const z = side < 2 ? (side === 0 ? b : -b) * flare : a * u * flare;
      let y = h * Math.pow(v, curve) + lift * uc * Math.pow(1 - v, 2.8);
      y -= sag * (1 - uc) * Math.pow(1 - v, 3.2);
      return [x, y + 0.014, z];
    };
    for (let side = 0; side < 4; side++) {
      for (let row = 1; row <= rows; row++) {
        const v = row / (rows + 1);
        const start = pos.length / 3;
        for (let i = 0; i <= across; i++) {
          const u = -0.97 + 1.94 * i / across;
          pos.push(...pointOnRoof(side, u, v));
          pos.push(...pointOnRoof(side, u, Math.min(0.995, v + 0.008)));
        }
        for (let i = 0; i < across; i++) {
          const a = start + i * 2;
          idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
    }
    const courses = new THREE.BufferGeometry();
    courses.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    courses.setIndex(idx);
    courses.computeVertexNormals();
    const courseMesh = new THREE.Mesh(courses, mats.roofSeam);
    courseMesh.castShadow = true;
    group.add(courseMesh);
  }

  // 檐口（曲线，翼角处上扬）
  const eavePts = [];
  const segX = Math.max(6, Math.round(w / 2.0));
  const segZ = Math.max(6, Math.round(d / 2.0));
  const eaveY = (u) => lift * Math.pow(Math.abs(u), 6) - sag * (1 - Math.pow(Math.abs(u), 6));
  const eaveS = (u) => 1 + 0.055 * Math.pow(Math.abs(u), 6);
  for (let i = 0; i <= segX; i++) {
    const u = (i / segX) * 2 - 1;
    eavePts.push(new THREE.Vector3(u * halfW * eaveS(u), eaveY(u), halfD * eaveS(u)));
  }
  for (let i = 1; i <= segZ; i++) {
    const u = 1 - (i / segZ) * 2;
    eavePts.push(new THREE.Vector3(halfW * eaveS(u), eaveY(u), u * halfD * eaveS(u)));
  }
  for (let i = 1; i <= segX; i++) {
    const u = 1 - (i / segX) * 2;
    eavePts.push(new THREE.Vector3(u * halfW * eaveS(u), eaveY(u), -halfD * eaveS(u)));
  }
  for (let i = 1; i <= segZ; i++) {
    const u = -1 + (i / segZ) * 2;
    eavePts.push(new THREE.Vector3(-halfW * eaveS(u), eaveY(u), u * halfD * eaveS(u)));
  }
  const eaveCurve = new THREE.CatmullRomCurve3(eavePts, true, 'centripetal');
  const eaveMesh = new THREE.Mesh(new THREE.TubeGeometry(eaveCurve, 160, 0.12, 4, true), mats.ridgeDark);
  eaveMesh.castShadow = true;
  group.add(eaveMesh);

  // 檐口板（瓦当 + 滴水），让屋檐有厚度
  {
    const pos = [], uv = [], idx = [];
    const n = eavePts.length;
    let acc = 0;
    for (let i = 0; i <= n; i++) {
      const p = eavePts[i % n];
      if (i > 0) acc += p.distanceTo(eavePts[(i - 1) % n]);
      pos.push(p.x, p.y + 0.06, p.z);
      pos.push(p.x, p.y - 0.34, p.z);
      uv.push(acc / 1.8, 0, acc / 1.8, 1);
    }
    for (let i = 0; i < n; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      idx.push(a, b, c, b, d, c);
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    group.add(new THREE.Mesh(g, mats.eave));
  }

  // 四条戗脊 + 翘角 + 风铃 + 走兽
  const corners = [
    [halfW, halfD, 1, 1], [-halfW, halfD, -1, 1], [-halfW, -halfD, -1, -1], [halfW, -halfD, 1, -1],
  ];
  for (const [cx, cz, sx, sz] of corners) {
    const pts = [];
    const n = 12;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = lerp(cx, sx * tw, t);
      const z = lerp(cz, sz * td, t);
      const y = h * Math.pow(t, curve) + lift * Math.pow(1 - t, 2.5) + 0.04;
      pts.push(new THREE.Vector3(x, y, z));
    }
    const c = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(c, 26, 0.14, 4, false), mats.ridge);
    tube.castShadow = true;
    group.add(tube);

    // 翘角
    const tip = new THREE.Vector3(cx, lift + 0.02, cz);
    const out = new THREE.Vector3(cx + sx * 1.3, lift + 1.05, cz + sz * 1.3);
    const ctrl = new THREE.Vector3(cx + sx * 0.95, lift + 0.32, cz + sz * 0.95);
    const horn = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(tip, ctrl, out), 10, 0.1, 4, false),
      mats.gold
    );
    horn.castShadow = true;
    group.add(horn);
    const curl = new THREE.Mesh(new THREE.SphereGeometry(0.15, 6, 5), mats.gold);
    curl.position.copy(out);
    group.add(curl);

    // 风铃
    if (bells) {
      const bell = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 6), mats.gold);
      bell.position.set(cx * 0.99, lift - 0.55, cz * 0.99);
      bell.rotation.x = Math.PI;
      group.add(bell);
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.055, 5, 4), mats.gold);
      bead.position.set(cx * 0.99, lift - 0.72, cz * 0.99);
      group.add(bead);
    }

    // 走兽
    if (beasts && (topW + topD) > 0.2) {
      for (let k = 1; k <= 3; k++) {
        const t = 0.22 + k * 0.1;
        const x = lerp(cx, sx * tw, t);
        const z = lerp(cz, sz * td, t);
        const y = h * Math.pow(t, curve) + lift * Math.pow(1 - t, 2.5) + 0.14;
        const b = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 5), mats.ridgeDark);
        b.position.set(x, y, z);
        group.add(b);
      }
    }
  }

  // 正脊（庑殿顶）
  if (topD < 0.06 && topW > 0.4) {
    group.add(box(topW, 0.26, 0.4, mats.ridge, 0, h + 0.1, 0));
    group.add(box(topW * 0.96, 0.1, 0.22, mats.gold, 0, h + 0.27, 0));
    for (const s of [-1, 1]) {
      const k = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.72, 5), mats.ridgeDark);
      k.position.set((topW / 2) * s, h + 0.5, 0);
      k.rotation.z = s * 0.22;
      group.add(k);
    }
  }
  group.userData.topY = h;
  group.userData.eaveY = 0;
  return group;
}

/* 攒尖屋顶 + 葫芦宝顶 */
function buildPyramidRoof(opts) {
  const g = buildRoof({ ...opts, topW: 0, topD: 0 });
  const h = opts.h;
  const prof = [];
  const add = (r, y) => prof.push(new THREE.Vector2(r, y));
  add(0.0, 0); add(0.62, 0.05); add(0.78, 0.35); add(0.52, 0.9);
  add(0.34, 1.3); add(0.62, 1.65); add(0.74, 2.15); add(0.45, 2.75);
  add(0.2, 3.1); add(0.26, 3.4); add(0.32, 3.7); add(0.1, 3.95); add(0, 4.1);
  const lathe = new THREE.Mesh(new THREE.LatheGeometry(prof, 18), MAT.gold);
  lathe.position.y = h + 0.06;
  lathe.castShadow = true;
  g.add(lathe);
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.3, 0.45, 12), MAT.ridge);
  seat.position.y = h + 0.15;
  g.add(seat);
  return g;
}

/* ================================================================== *
 *  栏杆 / 台阶 / 台基
 * ================================================================== */
function balustrade(len, h = 1.05, spacing = 1.6, mat = MAT.marble, panelMat = null) {
  const g = new THREE.Group();
  const n = Math.max(2, Math.round(len / spacing));
  const step = len / n;
  for (let i = 0; i <= n; i++) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, h, 0.16), mat);
    post.position.set(-len / 2 + i * step, h / 2, 0);
    post.castShadow = true;
    g.add(post);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 5), mat);
    cap.position.set(-len / 2 + i * step, h + 0.06, 0);
    g.add(cap);
  }
  for (const y of [h * 0.92, h * 0.52, h * 0.14]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(len, y === h * 0.92 ? 0.12 : 0.07, 0.09), mat);
    rail.position.set(0, y, 0);
    g.add(rail);
  }
  // 栏板
  const panel = new THREE.Mesh(
    new THREE.PlaneGeometry(len, h * 0.62),
    panelMat || new THREE.MeshToonMaterial({ color: 0xf0ebdd, side: THREE.DoubleSide })
  );
  panel.position.set(0, h * 0.36, 0);
  g.add(panel);
  return g;
}

/* 木栏杆（楼身平座） */
function woodRail(len, h = 0.95, spacing = 1.15) {
  const g = new THREE.Group();
  const n = Math.max(2, Math.round(len / spacing));
  const step = len / n;
  const geoms = [];
  for (let i = 0; i <= n; i++) {
    const p = new THREE.BoxGeometry(0.075, h, 0.075);
    p.translate(-len / 2 + i * step, h / 2, 0);
    geoms.push(p);
  }
  for (const y of [h - 0.05, h * 0.55]) {
    const r = new THREE.BoxGeometry(len, y > h * 0.8 ? 0.09 : 0.05, 0.07);
    r.translate(0, y, 0);
    geoms.push(r);
  }
  const merged = mergeGeometries(geoms, false);
  const m = new THREE.Mesh(merged, MAT.red);
  m.castShadow = true;
  g.add(m);
  // 栏板（低矮，带金色回纹）
  const panel = new THREE.Mesh(new THREE.BoxGeometry(len, h * 0.42, 0.035), MAT.railing);
  panel.position.y = h * 0.32;
  g.add(panel);
  return g;
}

function stairs(width, steps, rise, run, mat = MAT.marble) {
  const g = new THREE.Group();
  for (let i = 0; i < steps; i++) {
    const s = box(width, rise, run, mat, 0, rise / 2 + i * rise, -i * run);
    g.add(s);
  }
  return g;
}

/* ================================================================== *
 *  柱、斗栱、檐下构件
 * ================================================================== */
function columnsRing(half, height, count, r = 0.32, mat = MAT.column) {
  // 沿方形周边均匀布置 count 根柱（含角柱）
  const g = new THREE.Group();
  const gap = 0.0;
  const perimeter = half * 8;
  const n = count;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * 4;         // 0..4 四条边
    const side = Math.floor(t), f = t - side;
    let x = 0, z = 0;
    if (side === 0) { x = -half + f * 2 * half; z = half; }
    else if (side === 1) { x = half; z = half - f * 2 * half; }
    else if (side === 2) { x = half - f * 2 * half; z = -half; }
    else { x = -half; z = -half + f * 2 * half; }
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.05, height, 10), mat);
    c.position.set(x, height / 2, z);
    c.castShadow = true;
    g.add(c);
    // 柱础
    const base = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.5, r * 1.6, 0.22, 10), MAT.stone);
    base.position.set(x, 0.11, z);
    g.add(base);
  }
  return g;
}

/* 檐下一圈斗栱（几何体 + 贴图带） */
function bracketRing(half, y, height = 0.75) {
  const g = new THREE.Group();
  const w = half * 2;
  for (const [x, z, rot] of [[0, half, 0], [half, 0, Math.PI / 2], [0, -half, Math.PI], [-half, 0, -Math.PI / 2]]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(w, height, 0.16), MAT.bracket);
    band.position.set(x, y, z);
    band.rotation.y = rot;
    band.castShadow = true;
    g.add(band);
    // 挑出的栱头
    const n = Math.max(4, Math.round(w / 1.4));
    for (let i = 0; i < n; i++) {
      const bx = -w / 2 + (i + 0.5) * (w / n);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.5), MAT.red);
      arm.position.set(bx * Math.cos(rot) + Math.sin(rot) * 0.0, y + height * 0.05, 0);
      // 简化：沿面对面方向摆放
      const dir = new THREE.Vector3(x, 0, z).normalize();
      arm.position.set(x * 0.98 + Math.cos(rot) * bx, y + height * 0.05, z * 0.98 - Math.sin(rot) * bx);
      arm.rotation.y = rot;
      arm.translateZ(0.12);
      g.add(arm);
    }
  }
  return g;
}

/* 匾额（带边框厚度） */
function plaque(text, w, h, opts = {}) {
  const t = plaqueTexture(text, opts);
  const g = new THREE.Group();
  const board = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.14), MAT.darkWood);
  board.castShadow = true;
  g.add(board);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 0.985, h * 0.985),
    new THREE.MeshToonMaterial({ map: t })
  );
  face.position.z = 0.075;
  g.add(face);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w * 1.07, h * 1.12, 0.05), MAT.gold);
  frame.position.z = -0.04;
  g.add(frame);
  return g;
}

/* 灯笼（夜间发光） */
function lantern(r = 0.42) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), new THREE.MeshToonMaterial({
    color: 0xe2472f, emissive: 0xff5a2a, emissiveIntensity: 0.25,
  }));
  body.scale.y = 1.25;
  g.add(body);
  const capT = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.45, 0.1, 8), MAT.gold);
  capT.position.y = r * 1.2; g.add(capT);
  const capB = capT.clone(); capB.position.y = -r * 1.2; g.add(capB);
  const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, r * 1.0, 5), MAT.gold);
  tassel.position.y = -r * 1.9; g.add(tassel);
  g.userData.glow = body;
  return g;
}

/* 华表 / 石灯 */
function stoneLamp() {
  const g = new THREE.Group();
  g.add(cyl(0.28, 0.4, 0.3, 8, MAT.stone, 0, 0.15, 0));
  g.add(cyl(0.12, 0.16, 2.2, 8, MAT.stone, 0, 1.3, 0));
  const house = box(0.62, 0.62, 0.62, MAT.stone, 0, 2.7, 0);
  g.add(house);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.4, 4), MAT.stone);
  roof.position.y = 3.2; roof.rotation.y = Math.PI / 4; g.add(roof);
  return g;
}
