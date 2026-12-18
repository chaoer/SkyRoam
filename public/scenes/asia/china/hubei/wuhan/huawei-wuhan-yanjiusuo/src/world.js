/* ============================================================
   场景构建：地形、道路、建筑、水体、景观、周边城市
   ============================================================ */
(function () {
  const HW = window.HW = window.HW || {};
  const L = HW.layout;
  const S = L.S;

  const rand = (function (seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })(20250601);

  // ---------- 几何工具 ----------
  function mergeGeos(geos) {
    const pos = [], nor = [], uv = [];
    for (const g0 of geos) {
      const g = g0.index ? g0.toNonIndexed() : g0;
      pos.push(...g.attributes.position.array);
      nor.push(...g.attributes.normal.array);
      if (g.attributes.uv) uv.push(...g.attributes.uv.array);
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    if (uv.length) out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return out;
  }

  // 矩形（园区的长条翼楼），中心 (u,v)，长 L，宽 W，圆角 r，返回 shape（x=u, y=-v）
  function rectShape(u, v, len, wid, r) {
    const s = new THREE.Shape();
    const x0 = u - len / 2, x1 = u + len / 2;
    const y0 = -(v + wid / 2), y1 = -(v - wid / 2); // shape 坐标
    r = Math.min(r || 0, len / 2, wid / 2);
    if (r <= 0.01) {
      s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1); s.closePath();
      return s;
    }
    s.moveTo(x0 + r, y0);
    s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r);
    s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1);
    s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r);
    s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
    return s;
  }

  function extrudeMesh(shape, h, capMat, sideMat, bevel) {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: h, bevelEnabled: !!bevel, bevelThickness: bevel ? 0.25 : 0,
      bevelSize: bevel ? 0.25 : 0, bevelSegments: 1, curveSegments: 5,
    });
    const mesh = new THREE.Mesh(geo, [capMat, sideMat]);
    mesh.rotation.x = -Math.PI / 2;
    mesh.castShadow = true; mesh.receiveShadow = true;
    return mesh;
  }

  function shapePlane(shape, mat, y) {
    const m = new THREE.Mesh(new THREE.ShapeGeometry(shape, 8), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = y || 0;
    m.receiveShadow = true;
    return m;
  }

  // 环形楼板：以中心做角度射线，外轮廓 + 内椭圆 → 干净的环形屋面
  function frameSlab(outline, center, ell, hBot, hTop, mat, N) {
    N = N || 128;
    const pos = [], idx = [];
    const { rx, ry, rot } = ell;
    const cr = Math.cos(-rot), sr = Math.sin(-rot);
    const n = outline.length;
    for (let k = 0; k < N; k++) {
      const ang = k / N * Math.PI * 2;
      const dx = Math.cos(ang), dy = Math.sin(ang);
      // 与外轮廓求最远交点
      let tMax = 0;
      for (let i = 0; i < n; i++) {
        const A = outline[i], B = outline[(i + 1) % n];
        const ex = B[0] - A[0], ey = B[1] - A[1];
        const det = -dx * ey + ex * dy;
        if (Math.abs(det) < 1e-9) continue;
        const wx = A[0] - center.x, wy = A[1] - center.y;
        const t = (-wx * ey + ex * wy) / det;
        const sPar = (dx * wy - dy * wx) / det;
        if (sPar >= -1e-6 && sPar <= 1 + 1e-6 && t > 0) tMax = Math.max(tMax, t);
      }
      if (tMax <= 0) continue;
      const ox = center.x + dx * tMax, oy = center.y + dy * tMax;
      const lx = dx * cr - dy * sr, ly = dx * sr + dy * cr;
      const ri = 1 / Math.sqrt((lx * lx) / (rx * rx) + (ly * ly) / (ry * ry) + 1e-9);
      const ix = center.x + dx * ri, iy = center.y + dy * ri;
      pos.push(ox, oy, hTop);
      pos.push(ix, iy, hTop);
      pos.push(ox, oy, hBot);
      pos.push(ix, iy, hBot);
    }
    const M2 = pos.length / 12; // 实际采样数
    for (let i = 0; i < M2; i++) {
      const j = (i + 1) % M2;
      const a = i * 4, b = j * 4;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
      idx.push(a + 2, a + 3, b + 2, b + 2, a + 3, b + 3);
      idx.push(a, a + 2, b, b, a + 2, b + 2);
      idx.push(a + 1, b + 1, a + 3, b + 1, b + 3, a + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.rotation.x = -Math.PI / 2;
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  // 平面多边形（shape 坐标）
  function flatShape(points, mat, y) {
    const s = new THREE.Shape();
    s.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) s.lineTo(points[i][0], points[i][1]);
    s.closePath();
    const g = new THREE.ShapeGeometry(s);
    const m = new THREE.Mesh(g, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = y || 0;
    m.receiveShadow = true;
    return m;
  }

  // 世界坐标折线 → 光带 / 路面
  function ribbon(pts, width, y, mat, uvLenScale) {
    const n = pts.length;
    if (n < 2) return null;
    const left = [], right = [];
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const pPrev = pts[Math.max(0, i - 1)], pNext = pts[Math.min(n - 1, i + 1)];
      let dx = pNext[0] - pPrev[0], dz = pNext[1] - pPrev[1];
      const len = Math.hypot(dx, dz) || 1;
      dx /= len; dz /= len;
      const nx = -dz, nz = dx;
      left.push([p[0] + nx * width / 2, p[1] + nz * width / 2]);
      right.push([p[0] - nx * width / 2, p[1] - nz * width / 2]);
    }
    const pos = [], uv = [], idx = [];
    let dist = 0;
    for (let i = 0; i < n; i++) {
      if (i > 0) dist += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      const u = dist / (uvLenScale || 1);
      pos.push(left[i][0], 0, left[i][1]);
      pos.push(right[i][0], 0, right[i][1]);
      uv.push(u, 0);
      uv.push(u, width / (uvLenScale || 1));
      if (i < n - 1) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.y = y;
    mesh.receiveShadow = true;
    return mesh;
  }

  function offsetPolyline(pts, off) {
    const n = pts.length, out = [];
    for (let i = 0; i < n; i++) {
      const prev = pts[Math.max(0, i - 1)], next = pts[Math.min(n - 1, i + 1)];
      let dx = next[0] - prev[0], dz = next[1] - prev[1];
      const len = Math.hypot(dx, dz) || 1; dx /= len; dz /= len;
      out.push([pts[i][0] - dz * off, pts[i][1] + dx * off]);
    }
    return out;
  }

  function pointSegDist(px, pz, a, b) {
    const vx = b[0] - a[0], vz = b[1] - a[1];
    const wx = px - a[0], wz = pz - a[1];
    const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / (vx * vx + vz * vz || 1)));
    return Math.hypot(px - (a[0] + vx * t), pz - (a[1] + vz * t));
  }
  function polyDist(px, pz, pts) {
    let d = 1e9;
    for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, pointSegDist(px, pz, pts[i], pts[i + 1]));
    return d;
  }

  /* ============================================================
     构建入口
     ============================================================ */
  HW.buildWorld = function (scene, tex) {
    const M = {};
    // ---- 材质 ----
    M.white = new THREE.MeshStandardMaterial({ color: 0xd2ccbf, roughness: 0.84, metalness: 0.04 });
    M.whiteBright = new THREE.MeshStandardMaterial({ color: 0xeae6dc, roughness: 0.58, metalness: 0.02 });
    M.concrete = new THREE.MeshStandardMaterial({ color: 0x9aa0a4, roughness: 0.9 });
    M.darkMetal = new THREE.MeshStandardMaterial({ color: 0x4c535a, roughness: 0.45, metalness: 0.6 });
    M.equip = new THREE.MeshStandardMaterial({ color: 0x8f959c, roughness: 0.65, metalness: 0.35 });
    M.roof = new THREE.MeshStandardMaterial({ map: tex.roof, color: 0xd2ccc0, roughness: 0.95 });
    M.roof2 = new THREE.MeshStandardMaterial({ map: tex.roof, color: 0xc6c0b4, roughness: 0.95 });
    M.glassRoof = new THREE.MeshStandardMaterial({ color: 0x1d3d44, roughness: 0.12, metalness: 0.6, transparent: true, opacity: 0.72 });
    M.greenGlass = new THREE.MeshStandardMaterial({ color: 0x3f6f5e, roughness: 0.15, metalness: 0.5, transparent: true, opacity: 0.75 });
    M.storefront = new THREE.MeshStandardMaterial({ map: tex.storefront, roughness: 0.22, metalness: 0.55, envMapIntensity: 1.15 });
    M.storefront.emissive = new THREE.Color(0xffd9a0);
    M.storefront.emissiveIntensity = 0;
    M.asphalt = new THREE.MeshStandardMaterial({ map: tex.asphalt, color: 0xc9cbca, roughness: 0.94, side: THREE.DoubleSide });
    M.sidewalk = new THREE.MeshStandardMaterial({ map: tex.paving, color: 0xbdb8ab, roughness: 0.9, side: THREE.DoubleSide });
    M.paving = new THREE.MeshStandardMaterial({ map: tex.paving, color: 0xc4bfb2, roughness: 0.88, side: THREE.DoubleSide });
    M.pavingWarm = new THREE.MeshStandardMaterial({ map: tex.pavingWarm, color: 0xcfc8b9, roughness: 0.86, side: THREE.DoubleSide });
    M.grass = new THREE.MeshStandardMaterial({ map: tex.grass, color: 0xa9b795, roughness: 1 });
    M.lane = new THREE.MeshStandardMaterial({ color: 0xdedbd2, roughness: 0.8, side: THREE.DoubleSide });
    M.curb = new THREE.MeshStandardMaterial({ color: 0xc3c0b7, roughness: 0.92, side: THREE.DoubleSide });
    M.hedge = new THREE.MeshStandardMaterial({ map: tex.hedge, roughness: 1, color: 0x76895f });
    M.trunk = new THREE.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 1 });
    M.leaf = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, vertexColors: false });
    M.conifer = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
    M.soil = new THREE.MeshStandardMaterial({ color: 0x6e614d, roughness: 1 });
    M.rail = new THREE.MeshStandardMaterial({ color: 0x9aa2a8, roughness: 0.35, metalness: 0.85 });
    M.tramBody = new THREE.MeshStandardMaterial({ color: 0xf3f4f2, roughness: 0.35, metalness: 0.25 });
    M.tramGlass = new THREE.MeshStandardMaterial({ color: 0x14232b, roughness: 0.15, metalness: 0.7 });
    M.tramStripe = new THREE.MeshStandardMaterial({ color: 0x2b7a63, roughness: 0.5 });

    M.invisible = new THREE.MeshBasicMaterial({ visible: false });
    M.facades = tex.facades.map((f, i) => {
      const m = new THREE.MeshStandardMaterial({
        map: f.map, emissiveMap: f.emissive, emissive: new THREE.Color(0xffcf96),
        emissiveIntensity: 0, roughness: 0.26, metalness: 0.5, envMapIntensity: 1.15,
      });
      m.userData.variant = i;
      return m;
    });

    const pickables = [];

    function makeParkBench(w, woodMat, metalMat) {
      // 参考图：暖色木板条 + 黑色铸铁侧框（弯腿、扶手）
      const g = new THREE.Group();
      const W = w || 1.8;
      for (let i = 0; i < 4; i++) {
        const sl = new THREE.Mesh(new THREE.BoxGeometry(W, 0.06, 0.12), woodMat);
        sl.position.set(0, 0.46, -0.21 + i * 0.14);
        g.add(sl);
      }
      for (let i = 0; i < 5; i++) {
        const sl = new THREE.Mesh(new THREE.BoxGeometry(W, 0.095, 0.045), woodMat);
        sl.position.set(0, 0.6 + i * 0.105, -0.27 - i * 0.01);
        sl.rotation.x = -0.17;
        g.add(sl);
      }
      for (const sx of [-W / 2 + 0.05, W / 2 - 0.05]) {
        const front = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.5, 0.07), metalMat);
        front.position.set(sx, 0.25, 0.2); front.rotation.x = 0.16; g.add(front);
        const rear = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.58, 0.07), metalMat);
        rear.position.set(sx, 0.29, -0.22); rear.rotation.x = -0.24; g.add(rear);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.52), metalMat);
        rail.position.set(sx, 0.47, 0); g.add(rail);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.5), metalMat);
        arm.position.set(sx, 0.65, 0.02); g.add(arm);
        const armPost = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.05), metalMat);
        armPost.position.set(sx, 0.56, 0.22); g.add(armPost);
        const curve = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.028, 6, 10, Math.PI / 2), metalMat);
        curve.position.set(sx, 0.65, 0.27); curve.rotation.y = Math.PI / 2; curve.rotation.z = Math.PI; g.add(curve);
      }
      g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      return g;
    }
    const out = { pickables, lampsGlow: [], waterNormals: [tex.waterN] };

    /* ---------- 地形：水体下沉 + 岸坡缓坡 + 可配置土丘/洼地 ---------- */
    const TER = window.HW_TERRAIN || { waterLevel: -1.35, bankWidth: 9, basinDepth: 0.45, mounds: [], basins: [] };
    const waterWorldPolys = (HW.ANN.water || []).map(w => w.pts.map(q => L.pWorld(q[0], q[1])));
    const waterBBoxes = waterWorldPolys.map(pts => {
      const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]);
      return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    });
    // 桥下水体：沿桥中心线找两段水面之间的缺口，用圆头（胶囊）水域平滑连接
    const bridgeConnectors = [];
    {
      const closestOnPoly = (x, z, P) => {
        let best = null;
        for (let i2 = 0; i2 < P.length; i2++) {
          const a = P[i2], b = P[(i2 + 1) % P.length];
          const vx = b[0] - a[0], vz = b[1] - a[1];
          const l2 = vx * vx + vz * vz || 1;
          const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / l2));
          const px = a[0] + vx * t, pz = a[1] + vz * t;
          const d = Math.hypot(x - px, z - pz);
          if (!best || d < best.d) best = { d, x: px, z: pz };
        }
        return best;
      };
      const centroids = waterWorldPolys.map(P => P.reduce((a, q) => [a[0] + q[0] / P.length, a[1] + q[1] / P.length], [0, 0]));
      const pullIn = (pt, ci, k) => {
        const c = centroids[ci];
        const dx = c[0] - pt[0], dz = c[1] - pt[1];
        const l = Math.hypot(dx, dz) || 1;
        return [pt[0] + dx / l * Math.min(k, l), pt[1] + dz / l * Math.min(k, l)];
      };
      const capsule = (A, B, R) => {
        // 平滑椭圆：长轴沿 A→B（两端伸进水体内部），短轴为半径 R，绝不自交
        const dx = B[0] - A[0], dz = B[1] - A[1];
        const dist = Math.hypot(dx, dz) || 1;
        const ang = Math.atan2(dz, dx);
        const cx = (A[0] + B[0]) / 2, cz = (A[1] + B[1]) / 2;
        const a = dist / 2 + R, b = R;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const out = [];
        const N = 40;
        for (let i2 = 0; i2 < N; i2++) {
          const t = i2 / N * Math.PI * 2;
          const ex = Math.cos(t) * a, ez = Math.sin(t) * b;
          out.push([cx + ex * ca - ez * sa, cz + ex * sa + ez * ca]);
        }
        return out;
      };
      for (const r of (HW.ANN.roads || []).filter(r => r.bridge)) {
        const pts = r.pts.map(q => [(q[0] - 2500) * L.S, (q[1] - 2700) * L.S]);
        let total = 0;
        for (let i2 = 0; i2 < pts.length - 1; i2++) total += Math.hypot(pts[i2 + 1][0] - pts[i2][0], pts[i2 + 1][1] - pts[i2][1]);
        if (total < 1) continue;
        const step = 1;
        const sampleAt = (d) => {
          let acc = 0;
          for (let i2 = 0; i2 < pts.length - 1; i2++) {
            const seg = Math.hypot(pts[i2 + 1][0] - pts[i2][0], pts[i2 + 1][1] - pts[i2][1]);
            if (acc + seg >= d) { const t = seg ? (d - acc) / seg : 0; return [pts[i2][0] + (pts[i2 + 1][0] - pts[i2][0]) * t, pts[i2][1] + (pts[i2 + 1][1] - pts[i2][1]) * t]; }
            acc += seg;
          }
          return pts[pts.length - 1].slice();
        };
        const samples = [];
        for (let d = 0; d <= total; d += step) samples.push(sampleAt(d));
        const inW = samples.map(p2 => waterWorldPolys.some(P => terrInPoly(p2[0], p2[1], P)));
        const insideCount = inW.filter(Boolean).length;
        let gap = null, i2 = 0;
        while (i2 < samples.length) {
          if (inW[i2]) { i2++; continue; }
          let j2 = i2;
          while (j2 < samples.length && !inW[j2]) j2++;
          if (i2 > 0 && j2 < samples.length && inW[i2 - 1] && inW[j2]) {
            const len = (j2 - i2 + 1) * step;
            if (!gap || len > gap.len) gap = { len, i0: i2 - 1, i1: j2 };
          }
          i2 = j2;
        }
        if (!gap && insideCount > samples.length * 0.7) continue;
        let A = null, B = null, R = Math.max(5, (r.w || 2) / 2 + 4.5);
        if (gap) {
          A = sampleAt(Math.max(0, gap.i0 * step - 3));
          B = sampleAt(Math.min(total, gap.i1 * step + 3));
        } else {
          const mid = samples[Math.floor(samples.length / 2)];
          let best = null;
          for (let a2 = 0; a2 < waterWorldPolys.length; a2++) {
            const ca = closestOnPoly(mid[0], mid[1], waterWorldPolys[a2]);
            for (let b2 = a2 + 1; b2 < waterWorldPolys.length; b2++) {
              const cb = closestOnPoly(mid[0], mid[1], waterWorldPolys[b2]);
              const dAB = Math.hypot(ca.x - cb.x, ca.z - cb.z);
              if (dAB > 40) continue;
              const score = dAB + (ca.d + cb.d) * 1.1;
              if (!best || score < best.score) best = { score, A: [ca.x, ca.z], B: [cb.x, cb.z], d: dAB, ia: a2, ib: b2 };
            }
          }
          if (!best || best.d < 0.8) continue;
          A = pullIn(best.A, best.ia, 3);
          B = pullIn(best.B, best.ib, 3);
          R = Math.max(R, Math.min(8, best.d * 0.3));
        }
        bridgeConnectors.push({ quad: capsule(A, B, R) });
      }
    }

    function terrInPoly(x, z, pts) {
      let ins = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const xi = pts[i][0], zi = pts[i][1], xj = pts[j][0], zj = pts[j][1];
        if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) ins = !ins;
      }
      return ins;
    }
    function terrDist(x, z, pts) {
      let d = 1e9;
      for (let i = 0; i < pts.length; i++) d = Math.min(d, pointSegDist(x, z, pts[i], pts[(i + 1) % pts.length]));
      return d;
    }
    const annTerrainPoints = (HW.ANN.terrainPoints || []).map(f => {
      const p0 = f.pts[0];
      return { x: (p0[0] - 2500) * L.S, z: (p0[1] - 2700) * L.S, dh: f.dh || 0, r: f.radius || 25, mode: f.mode || 'both' };
    });
    const annTerrainLines = (HW.ANN.terrainLines || []).map(f => ({
      pts: f.pts.map(q => [(q[0] - 2500) * L.S, (q[1] - 2700) * L.S]), dh: f.dh || 0, w: f.width || 15,
    }));
    const annTerrainAreas = (HW.ANN.terrainAreas || []).map(f => ({
      pts: f.pts.map(q => [(q[0] - 2500) * L.S, (q[1] - 2700) * L.S]), dh: f.dh || 0,
    }));
    function terrainHeight(x, z) {
      let h = 0;
      let insideWater = false;
      for (let i = 0; i < waterWorldPolys.length; i++) {
        const bb = waterBBoxes[i];
        if (x < bb[0] - TER.bankWidth || x > bb[1] + TER.bankWidth || z < bb[2] - TER.bankWidth || z > bb[3] + TER.bankWidth) continue;
        const pts = waterWorldPolys[i];
        if (terrInPoly(x, z, pts)) {
          insideWater = true;
          h = Math.min(h, TER.waterLevel - (TER.basinDepth || 0.4));
        } else {
          const d = terrDist(x, z, pts);
          if (d < TER.bankWidth) {
            const t = Math.min(1, d / TER.bankWidth);
            const s2 = t * t * (3 - 2 * t);
            h = Math.min(h, TER.waterLevel + (0 - TER.waterLevel) * s2);
          }
        }
      }
      // 桥下走廊也压到水底，避免桥下露出草地
      {
        const bed = TER.waterLevel - (TER.basinDepth || 0.4);
        for (const c of bridgeConnectors) {
          if (terrInPoly(x, z, c.quad)) { insideWater = true; h = Math.min(h, bed); }
          else {
            const d = terrDist(x, z, c.quad);
            if (d < 5) {
              const t = 1 - d / 5, s2 = t * t * (3 - 2 * t);
              h = Math.min(h, bed * s2);
            }
          }
        }
      }
      for (const m of (TER.mounds || [])) {
        const d = Math.hypot(x - m.x, z - m.z);
        if (d < m.r) { const t = 1 - d / m.r; h += (m.h || 2) * t * t; }
      }
      for (const b of (TER.basins || [])) {
        const d = Math.hypot(x - b.x, z - b.z);
        if (d < b.r) { const t = 1 - d / b.r; h -= (b.depth || 1) * t * t; }
      }
      // 标注的地形点 / 地形线
      for (const p of annTerrainPoints) {
        const d = Math.hypot(x - p.x, z - p.z);
        if (d < p.r) { const k = 1 - d / p.r; h += p.dh * k * k * (3 - 2 * k); }
      }
      for (const l of annTerrainLines) {
        let d = 1e9;
        for (let i = 0; i < l.pts.length - 1; i++) {
          const A = l.pts[i], B = l.pts[i + 1];
          const vx = B[0] - A[0], vz = B[1] - A[1];
          const len2 = vx * vx + vz * vz || 1;
          const t = Math.max(0, Math.min(1, ((x - A[0]) * vx + (z - A[1]) * vz) / len2));
          d = Math.min(d, Math.hypot(x - (A[0] + vx * t), z - (A[1] + vz * t)));
        }
        if (d < l.w) {
          const k = 1 - d / l.w;
          const e0 = Math.hypot(x - l.pts[0][0], z - l.pts[0][1]);
          const e1 = Math.hypot(x - l.pts[l.pts.length - 1][0], z - l.pts[l.pts.length - 1][1]);
          const endT = Math.min(1, Math.min(e0, e1) / 12);
          const endF = endT * endT * (3 - 2 * endT); // 端点 12m 内平滑收头
          h += l.dh * k * k * endF;
        }
      }
      for (const a of annTerrainAreas) {
        let ins = false, dmin = 1e9;
        for (let i = 0, j = a.pts.length - 1; i < a.pts.length; j = i++) {
          const xi = a.pts[i][0], zi = a.pts[i][1], xj = a.pts[j][0], zj = a.pts[j][1];
          if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) ins = !ins;
          dmin = Math.min(dmin, pointSegDist(x, z, a.pts[i], a.pts[j]));
        }
        if (ins) h += a.dh;
        else if (dmin < 6) { const k = 1 - dmin / 6; h += a.dh * k * k * (3 - 2 * k); }
      }
      // 水域内部不允许地形抬升，保证桥下仍是水面
      if (insideWater) h = Math.min(h, TER.waterLevel - (TER.basinDepth || 0.4));
      return h;
    }

    // ---- 地面 ----
    const groundGeo = new THREE.PlaneGeometry(1600, 1800, 320, 360);
    groundGeo.rotateX(-Math.PI / 2);
    {
      // UV 改成以米为单位，与草地贴图的 repeat(1/18) 匹配，保证 18m 一个循环
      const uv = groundGeo.attributes.uv;
      const gp = groundGeo.attributes.position;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, gp.getX(i), gp.getZ(i));
    }
    {
      const pa = groundGeo.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        const px = pa.getX(i), pz = pa.getZ(i) + 80;
        pa.setY(i, terrainHeight(px, pz));
      }
      // 道路附近压平，保证道路基本同一高度，并向外平滑过渡
      {
        const NX = 320, NZ = 360, GW = 1600, GH = 1800;
        const roads = [
          ...(HW.ANN.roads || []).filter(r => !r.bridge).map(r => ({ w: r.w || 2, pts: r.pts.map(q => L.pWorld(q[0], q[1])) })),
          ...L.roads.map(r => ({ w: r.w || 14, pts: r.pts.map(q => L.pWorld(q[0], q[1])) })),
        ];
        for (const r of roads) {
          const xs = r.pts.map(p => p[0]), zs = r.pts.map(p => p[1]);
          const x0 = Math.min(...xs) - r.w / 2 - 7, x1 = Math.max(...xs) + r.w / 2 + 7;
          const z0 = Math.min(...zs) - r.w / 2 - 7, z1 = Math.max(...zs) + r.w / 2 + 7;
          const ix0 = Math.max(0, Math.floor((x0 + GW / 2) / GW * NX));
          const ix1 = Math.min(NX, Math.ceil((x1 + GW / 2) / GW * NX));
          const iz0 = Math.max(0, Math.floor((z0 - 80 + GH / 2) / GH * NZ));
          const iz1 = Math.min(NZ, Math.ceil((z1 - 80 + GH / 2) / GH * NZ));
          for (let iz = iz0; iz <= iz1; iz++) {
            const z = -GH / 2 + iz * GH / NZ + 80;
            for (let ix = ix0; ix <= ix1; ix++) {
              const x = -GW / 2 + ix * GW / NX;
              let d = 1e9;
              for (let i = 0; i < r.pts.length - 1; i++) {
                const A = r.pts[i], B = r.pts[i + 1];
                const vx = B[0] - A[0], vz = B[1] - A[1];
                const l2 = vx * vx + vz * vz || 1;
                const t = Math.max(0, Math.min(1, ((x - A[0]) * vx + (z - A[1]) * vz) / l2));
                d = Math.min(d, Math.hypot(x - (A[0] + vx * t), z - (A[1] + vz * t)));
              }
              const edge = r.w / 2 + 4.0;
              if (d < edge + 6) {
                const idx = iz * (NX + 1) + ix;
                let h = pa.getY(idx);
                if (d < edge) h = 0;
                else { const t2 = (d - edge) / 6; h *= t2 * t2 * (3 - 2 * t2); }
                pa.setY(idx, h);
              }
            }
          }
        }
      }
      // 停车位 / 充电车位区域压平：地形修改遇到车位直接裁剪
      {
        const NX = 320, NZ = 360, GW = 1600, GH = 1800;
        const pa2 = groundGeo.attributes.position;
        const idxOf = (ix, iz) => iz * (NX + 1) + ix;
        const smooth = (t) => t * t * (3 - 2 * t);
        const roadA = (HW.ANN.roads || []).filter(r => (r.w || 0) > 2.05).map(r => r.pts.map(q => L.pWorld(q[0], q[1])));
        const nearestRoad = (x, z) => {
          let best = null;
          for (const pts of roadA) for (let i = 0; i < pts.length - 1; i++) {
            const A = pts[i], B = pts[i + 1];
            const vx = B[0] - A[0], vz = B[1] - A[1];
            const len2 = vx * vx + vz * vz || 1;
            const t = Math.max(0, Math.min(1, ((x - A[0]) * vx + (z - A[1]) * vz) / len2));
            const px = A[0] + vx * t, pz = A[1] + vz * t;
            const d = Math.hypot(x - px, z - pz);
            if (!best || d < best.d) best = { d, x: px, z: pz };
          }
          return best;
        };
        // 标注的停车/车库区域
        for (const f of (HW.ANN.parking || [])) {
          const pts = f.pts.map(q => L.pWorld(q[0], q[1]));
          const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]);
          const ix0 = Math.max(0, Math.floor((Math.min(...xs) - 7 + GW / 2) / GW * NX));
          const ix1 = Math.min(NX, Math.ceil((Math.max(...xs) + 7 + GW / 2) / GW * NX));
          const iz0 = Math.max(0, Math.floor((Math.min(...zs) - 80 - 7 + GH / 2) / GH * NZ));
          const iz1 = Math.min(NZ, Math.ceil((Math.max(...zs) - 80 + 7 + GH / 2) / GH * NZ));
          for (let iz = iz0; iz <= iz1; iz++) {
            const z = -GH / 2 + iz * GH / NZ + 80;
            for (let ix = ix0; ix <= ix1; ix++) {
              const x = -GW / 2 + ix * GW / NX;
              let ins = false, dmin = 1e9;
              for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
                const xi = pts[i][0], zi = pts[i][1], xj = pts[j][0], zj = pts[j][1];
                if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) ins = !ins;
                dmin = Math.min(dmin, pointSegDist(x, z, pts[i], pts[j]));
              }
              const k = idxOf(ix, iz);
              if (ins || dmin < 1.5) pa2.setY(k, 0);
              else if (dmin < 6) { const t = (dmin - 1.5) / 4.5; pa2.setY(k, pa2.getY(k) * smooth(t)); }
            }
          }
        }
        // 充电停车排
        for (const p2 of (window.HW_PROPS || [])) {
          if (p2.type !== 'chargers' && p2.type !== 'parkingChargers') continue;
          const n = p2.n || 6, halfRow = n * 2.9 / 2, halfDepth = 5.2 / 2;
          const nr = nearestRoad(p2.x, p2.z);
          let yaw = 0;
          if (nr) {
            let dx = nr.x - p2.x, dz = nr.z - p2.z;
            const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
            yaw = Math.atan2(dz, -dx);
          }
          const rad = Math.max(halfRow, halfDepth) + 6;
          const ix0 = Math.max(0, Math.floor((p2.x - rad + GW / 2) / GW * NX));
          const ix1 = Math.min(NX, Math.ceil((p2.x + rad + GW / 2) / GW * NX));
          const iz0 = Math.max(0, Math.floor((p2.z - rad - 80 + GH / 2) / GH * NZ));
          const iz1 = Math.min(NZ, Math.ceil((p2.z + rad - 80 + GH / 2) / GH * NZ));
          const cy = Math.cos(yaw), sy = Math.sin(yaw);
          for (let iz = iz0; iz <= iz1; iz++) {
            const z = -GH / 2 + iz * GH / NZ + 80;
            for (let ix = ix0; ix <= ix1; ix++) {
              const x = -GW / 2 + ix * GW / NX;
              const wx = x - p2.x, wz = z - p2.z;
              const lx = wx * cy - wz * sy;
              const lz = wx * sy + wz * cy;
              const ox = Math.max(0, Math.abs(lx) - (halfDepth + 1.8));
              const oz = Math.max(0, Math.abs(lz) - (halfRow + 1.0));
              const dOut = Math.hypot(ox, oz);
              if (dOut < 0.01) pa2.setY(idxOf(ix, iz), 0);
              else if (dOut < 4) { const t = dOut / 4; pa2.setY(idxOf(ix, iz), pa2.getY(idxOf(ix, iz)) * smooth(t)); }
            }
          }
        }
      }
      // 最终回填：水体（含桥下连接水域）必须低于水面，避免被道路/车位压平盖住
      {
        const WL2 = TER.waterLevel || -1.35;
        const bed2 = WL2 - (TER.basinDepth || 0.4);
        const paW = groundGeo.attributes.position;
        const sw = (t) => t * t * (3 - 2 * t);
        for (let i = 0; i < paW.count; i++) {
          const x = paW.getX(i), z = paW.getZ(i) + 80;
          let h = paW.getY(i);
          for (const P of waterWorldPolys) {
            if (terrInPoly(x, z, P)) { h = Math.min(h, bed2); continue; }
            const d = terrDist(x, z, P);
            if (d < TER.bankWidth) {
              const s2 = sw(d / TER.bankWidth);
              h = Math.min(h, WL2 + (Math.max(h, WL2) - WL2) * s2);
            }
          }
          for (const c of bridgeConnectors) {
            if (terrInPoly(x, z, c.quad)) { h = Math.min(h, bed2); continue; }
            const d = terrDist(x, z, c.quad);
            if (d < 5) { const t = 1 - d / 5; h = Math.min(h, bed2 * sw(t)); }
          }
          paW.setY(i, h);
        }
      }
      groundGeo.computeVertexNormals();
      // 大尺度草色斑：顶点色制造 20~80m 的深浅变化，避免整片纯色
      {
        const pa3 = groundGeo.attributes.position;
        const cols = new Float32Array(pa3.count * 3);
        for (let i = 0; i < pa3.count; i++) {
          const x = pa3.getX(i), z = pa3.getZ(i);
          const n = Math.sin(x * 0.019 + z * 0.011) * 0.45
            + Math.sin(x * 0.0071 - z * 0.0165 + 1.7) * 0.33
            + Math.sin(x * 0.041 + z * 0.033 + 3.1) * 0.22;
          const v = 0.86 + n * 0.2;
          cols[i * 3] = v * 1.02;
          cols[i * 3 + 1] = v * 1.05;
          cols[i * 3 + 2] = v * 0.88;
        }
        groundGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      }
    }
    const grassGroundMat = M.grass.clone();
    grassGroundMat.vertexColors = true;
    const ground = new THREE.Mesh(groundGeo, grassGroundMat);
    ground.position.set(0, 0, 80);
    ground.receiveShadow = true;
    scene.add(ground);

    // 地面上实际可见高度采样（含道路/车位压平与水体回填）——所有落地物用它，避免悬空/埋入
    const G_NX = 320, G_NZ = 360, G_W = 1600, G_H = 1800;
    const groundPosAttr = groundGeo.attributes.position;
    const groundHArr = new Float32Array(groundPosAttr.count);
    for (let i = 0; i < groundPosAttr.count; i++) groundHArr[i] = groundPosAttr.getY(i);
    function groundAt(x, z) {
      const fx = (x + G_W / 2) / G_W * G_NX;
      const fz = (z - 80 + G_H / 2) / G_H * G_NZ;
      const ix = Math.max(0, Math.min(G_NX - 1, Math.floor(fx)));
      const iz = Math.max(0, Math.min(G_NZ - 1, Math.floor(fz)));
      const tx = Math.max(0, Math.min(1, fx - ix)), tz = Math.max(0, Math.min(1, fz - iz));
      const i00 = iz * (G_NX + 1) + ix;
      const h00 = groundHArr[i00], h10 = groundHArr[i00 + 1];
      const h01 = groundHArr[i00 + G_NX + 1], h11 = groundHArr[i00 + G_NX + 2];
      return (h00 * (1 - tx) + h10 * tx) * (1 - tz) + (h01 * (1 - tx) + h11 * tx) * tz;
    }

    // ---- 道路 ----
    const roadPtsWorld = [];
    for (const r of L.roads) {
      const pts = r.pts.map(p => L.pWorld(p[0], p[1]));
      roadPtsWorld.push({ pts, w: r.w, kind: r.kind });
      const mat = r.kind === 'site' ? M.sidewalk : M.asphalt;
      const road = ribbon(pts, r.w, 0.015, mat, 12);
      if (road) scene.add(road);
      if (r.kind === 'site') continue;
      // 道牙
      scene.add(ribbon(offsetPolyline(pts, r.w / 2 + 0.2), 0.45, 0.12, M.curb, 4));
      scene.add(ribbon(offsetPolyline(pts, -(r.w / 2 + 0.2)), 0.45, 0.12, M.curb, 4));
      // 人行道
      scene.add(ribbon(offsetPolyline(pts, r.w / 2 + 2.2), 4.2, 0.09, M.sidewalk, 4));
      scene.add(ribbon(offsetPolyline(pts, -(r.w / 2 + 2.2)), 4.2, 0.09, M.sidewalk, 4));
      // 边线
      scene.add(ribbon(offsetPolyline(pts, r.w / 2 - 0.5), 0.18, 0.03, M.lane, 4));
      scene.add(ribbon(offsetPolyline(pts, -(r.w / 2 - 0.5)), 0.18, 0.03, M.lane, 4));
      // 中央虚线
      if (r.kind !== 'tram') addDashes(scene, pts, 0.0, 3.2, 5.5, M.lane);
    }
    // 路口广场（A 区南门 / B 区北门）
    scene.add(ribbon(L.roads[2].pts.map(p => L.pWorld(p[0], p[1])), L.roads[2].w, 0.01, M.asphalt, 12));

    // ---- 停车带 ----
    function parkingLot(x0, y0, x1, y1) {
      const a = L.pWorld(x0, y0), b = L.pWorld(x1, y1);
      const sh = new THREE.Shape();
      sh.moveTo(a[0], a[1]); sh.lineTo(b[0], a[1]); sh.lineTo(b[0], b[1]); sh.lineTo(a[0], b[1]); sh.closePath();
      const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), M.asphalt);
      m.rotation.x = -Math.PI / 2;
      m.position.y = 0.012;
      m.receiveShadow = true;
      scene.add(m);
      // 车位分隔（短标线）
      const nStall = Math.max(1, Math.round(Math.abs(b[1] - a[1]) / 2.75));
      for (let i = 0; i <= nStall; i++) {
        const z = Math.min(a[1], b[1]) + i * 2.75;
        for (const side of [-1, 1]) {
          const line = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.1), M.lane);
          line.rotation.x = -Math.PI / 2;
          line.position.set((a[0] + b[0]) / 2 + side * (Math.abs(b[0] - a[0]) / 2 - 2.8), 0.02, z);
          scene.add(line);
        }
      }
    }



    // ---- 标注道路 / 步道 / 小桥 ----
    if (HW.ANN && HW.ANN.roads) {
      for (const r of HW.ANN.roads) {
        const pts = r.pts.map(q => L.pWorld(q[0], q[1]));
        if (pts.length < 2) continue;
        const w = Math.max(r.w || 2, 2.2);
        if (r.bridge) {
          // 小桥：抬高桥面 + 栏杆立柱
          const deck = ribbon(pts, w + 1.1, 0.62, M.sidewalk, 4);
          if (deck) scene.add(deck);
          for (const side of [1, -1]) {
            const rail = offsetPolyline(pts, side * (w / 2 + 0.55));
            const top = ribbon(rail, 0.14, 1.55, M.whiteBright, 4);
            if (top) scene.add(top);
            let acc = 0;
            for (let i = 0; i < rail.length - 1; i++) {
              const a = rail[i], b = rail[i + 1];
              const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
              let t = 0;
              while (t < len) {
                const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.0, 0.1), M.whiteBright);
                post.position.set(a[0] + (b[0] - a[0]) * t / len, 1.1, a[1] + (b[1] - a[1]) * t / len);
                scene.add(post);
                t += 3.5;
              }
            }
          }
          // 两端坡道
          const rampW = w + 1.1;
          for (const atStart of [true, false]) {
            const a = atStart ? pts[0] : pts[pts.length - 1];
            const b = atStart ? pts[1] : pts[pts.length - 2];
            let dx = a[0] - b[0], dz = a[1] - b[1];
            const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
            const nx = -dz, nz = dx;
            const far = [a[0] + dx * 4, a[1] + dz * 4];
            const hw = rampW / 2;
            const posArr = [
              a[0] + nx * hw, 0.62, a[1] + nz * hw,
              a[0] - nx * hw, 0.62, a[1] - nz * hw,
              far[0] + nx * hw, 0.04, far[1] + nz * hw,
              far[0] - nx * hw, 0.04, far[1] - nz * hw,
            ];
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
            g.setIndex([0, 1, 2, 1, 3, 2]);
            g.computeVertexNormals();
            const m = new THREE.Mesh(g, M.sidewalk);
            m.receiveShadow = true;
            scene.add(m);
          }
        } else if ((r.w || 0) > 2.05) {
          const road = ribbon(pts, r.w, 0.035, M.asphalt, 12);
          if (road) scene.add(road);
          scene.add(ribbon(offsetPolyline(pts, r.w / 2 - 0.25), 0.12, 0.045, M.lane, 4));
          scene.add(ribbon(offsetPolyline(pts, -r.w / 2 + 0.25), 0.12, 0.045, M.lane, 4));
        } else {
          const path = ribbon(pts, w, 0.06, M.paving, 4);
          if (path) scene.add(path);
        }
      }
    }

    // ---- 广场 / 硬质铺装（用户标注） ----
    if (HW.ANN && HW.ANN.plaza) {
      for (const f of HW.ANN.plaza) {
        const pts = f.pts.map(q => L.pWorld(q[0], q[1]));
        if (pts.length < 3) continue;
        const sh = new THREE.Shape();
        sh.moveTo(pts[0][0], -pts[0][1]);
        for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], -pts[i][1]);
        sh.closePath();
        const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), M.pavingWarm);
        m.rotation.x = -Math.PI / 2;
        m.position.y = 0.04;
        m.receiveShadow = true;
        scene.add(m);
      }
    }

    // ---- 水体 ----
    const waterMats = [];
    function blobPoints(spec) {
      const pts = [];
      const R = (seed => { let a = seed; return () => { a = (a * 9301 + 49297) % 233280; return a / 233280; }; })(spec.seed || 1);
      const n = spec.n || 18;
      for (let i = 0; i < n; i++) {
        const t = i / n * Math.PI * 2;
        const k = 1 + (R() - 0.5) * 0.22;
        let x = spec.c[0] + Math.cos(t) * spec.rx * k;
        let y = spec.c[1] + Math.sin(t) * spec.ry * k;
        if (spec.rot) {
          const dx = x - spec.c[0], dy = y - spec.c[1];
          const c = Math.cos(spec.rot), s = Math.sin(spec.rot);
          x = spec.c[0] + dx * c - dy * s; y = spec.c[1] + dx * s + dy * c;
        }
        pts.push([x, y]);
      }
      return pts;
    }
    function addPond(spec, theta) {
      const px = spec.poly ? spec.poly : blobPoints(spec);
      const cen = spec.poly ? px.reduce((a, p) => [a[0] + p[0] / px.length, a[1] + p[1] / px.length], [0, 0]) : spec.c;
      const world = px.map(p => L.toWorld(p[0], p[1], theta));
      // 世界坐标建面
      const shapePts = world.map(p => [p[0], -p[1]]);
      // ShapeGeometry 且直接在 XZ 平面
      const sh = new THREE.Shape();
      sh.moveTo(shapePts[0][0], shapePts[0][1]);
      for (let i = 1; i < shapePts.length; i++) sh.lineTo(shapePts[i][0], shapePts[i][1]);
      sh.closePath();
      const wm = new THREE.MeshStandardMaterial({
        color: 0x0a1f1a, roughness: 0.92, metalness: 0.0, side: THREE.DoubleSide,
        normalMap: tex.waterN, normalScale: new THREE.Vector2(0.12, 0.12),
        transparent: true, opacity: 0.98, envMapIntensity: 0.0,
      });
      wm.normalMap.repeat.set(0.035, 0.035);
      waterMats.push(wm);
      const water = new THREE.Mesh(new THREE.ShapeGeometry(sh), wm);
      water.rotation.x = -Math.PI / 2;
      water.position.y = (TER.waterLevel || -1.35) + 0.03;
      water.receiveShadow = false;
      scene.add(water);
      // 湖心岛
      if (spec.islands) {
        for (const [ix, iy, ir] of spec.islands) {
          const c = L.toWorld(ix, iy, theta);
          const isl = new THREE.Mesh(new THREE.CylinderGeometry(ir * S, ir * S * 1.05, 0.6, 20), M.grass);
          isl.position.set(c[0], 0.1, c[1]);
          isl.receiveShadow = true;
          scene.add(isl);
          treeSpots.push({ x: c[0], z: c[1], kind: 'broad', s: 0.9 + rand() * 0.2 });
          treeSpots.push({ x: c[0] + 3, z: c[1] + 2, kind: 'shrub', s: 1 });
        }
      }
    }

    function addWaterSurface(worldPts, y) {
      const sh = new THREE.Shape();
      sh.moveTo(worldPts[0][0], -worldPts[0][1]);
      for (let i = 1; i < worldPts.length; i++) sh.lineTo(worldPts[i][0], -worldPts[i][1]);
      sh.closePath();
      const nm = tex.waterN.clone();
      nm.needsUpdate = true;
      nm.repeat.set(0.035, 0.035);
      const wm = new THREE.MeshStandardMaterial({
        color: 0x0a1f1a, roughness: 0.92, metalness: 0.0, side: THREE.DoubleSide,
        normalMap: nm, normalScale: new THREE.Vector2(0.12, 0.12),
        transparent: true, opacity: 0.98, envMapIntensity: 0.0,
      });
      const mesh = new THREE.Mesh(new THREE.ShapeGeometry(sh), wm);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = y;
      scene.add(mesh);
      waterMats.push(wm);
    }

    const treeSpots = [];
    out.treeSpots = treeSpots;

    // ---- 边界低矮灌木带（内退 4m，避免压到马路） ----
    function addBoundaryShrubs(sitePx, theta) {
      const ptsW = sitePx.map(p => L.toWorld(p[0], p[1], theta));
      const cen = ptsW.reduce((a, p) => [a[0] + p[0] / ptsW.length, a[1] + p[1] / ptsW.length], [0, 0]);
      const gate1 = L.pWorld(2630, 3272), gate2 = L.pWorld(2890, 3470);
      for (let i = 0; i < ptsW.length; i++) {
        const a = ptsW[i], b = ptsW[(i + 1) % ptsW.length];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const steps = Math.floor(len / 4.5);
        for (let k = 0; k < steps; k++) {
          const t = (k + 0.5) / steps;
          const x0 = a[0] + (b[0] - a[0]) * t, z0 = a[1] + (b[1] - a[1]) * t;
          let dx = cen[0] - x0, dz = cen[1] - z0;
          const l = Math.hypot(dx, dz) || 1;
          const x = x0 + dx / l * 4.5, z = z0 + dz / l * 4.5;
          if (Math.hypot(x - gate1[0], z - gate1[1]) < 18) continue;
          if (Math.hypot(x - gate2[0], z - gate2[1]) < 18) continue;
          treeSpots.push({ x, z, kind: 'shrub', s: 0.5 + rand() * 0.35 });
          if (rand() < 0.3) treeSpots.push({ x: x + (rand() - 0.5) * 2.5, z: z + (rand() - 0.5) * 2.5, kind: 'broad', s: 0.6 + rand() * 0.25 });
        }
      }
    }
    addBoundaryShrubs(L.siteA, L.THETA_A);
    addBoundaryShrubs(L.siteB, 0);

    // ---- 建筑 ----
    let wingIdCounter = 0;
    function buildWings(groupObj, data, theta) {
      const grp = new THREE.Group();
      grp.rotation.y = theta;
      grp.userData.theta = theta;
      const info = { id: data.id, name: data.name, kind: data.kind, floors: data.floors, en: data.en, desc: data.desc, area: 0 };
      const floorH = 4.2;
      const H = data.floors * floorH;

      for (const w of data.wings) {
        const [u, v] = L.toLocal(w.c[0], w.c[1], theta);
        const variant = M.facades[(wingIdCounter++) % M.facades.length];
        const shape = rectShape(u, v, w.len, w.wid, 1.4);
        const hUp = H - floorH;
        const upper = extrudeMesh(shape, hUp, M.roof, variant);
        upper.position.y = floorH;
        upper.userData.building = info;
        upper.userData.wing = w;
        grp.add(upper);
        pickables.push(upper);

        // 架空首层（内收 1.4m）
        const baseShape = rectShape(u, v, w.len - 2.8, w.wid - 2.8, 1.0);
        const base = extrudeMesh(baseShape, floorH, M.roof, M.storefront);
        base.position.y = 0.15;
        base.userData.building = info;
        base.castShadow = false;
        grp.add(base);
        pickables.push(base);
        // 基座
        const plinth = extrudeMesh(rectShape(u, v, w.len - 1.6, w.wid - 1.6, 1.1), 0.4, M.roof, M.concrete);
        plinth.position.y = 0;
        grp.add(plinth);
        // 楼前硬质铺装
        const apron = shapePlane(rectShape(u, v, w.len + 11, w.wid + 11, 4.2), M.pavingWarm, 0.026 + (wingIdCounter % 7) * 0.0006);
        grp.add(apron);

        // 成组的浅色遮阳片与层间阴影缝：按窗格分段，避免长翼立面被连续竖条切成梳齿。
        const finMat = M.whiteBright;
        const facadeTop = H - floorH;
        const finH = Math.max(0, facadeTop - 0.55);
        if (finH > 1.4) {
          const bayCount = Math.max(2, Math.floor(w.len / 24));
          const bayStep = w.len / bayCount;
          const finGeo = new THREE.BoxGeometry(0.12, finH, 0.24);
          for (const side of [-1, 1]) {
            for (let bay = 0; bay < bayCount; bay++) {
              if (bay % 3 === 2) continue;
              const x = u - w.len / 2 + bayStep * (bay + 0.5);
              const fin = new THREE.Mesh(finGeo, finMat);
              fin.position.set(x, floorH + finH / 2 + 0.16, v + side * (w.wid / 2 + 0.08));
              fin.rotation.y = side * 0.16;
              fin.castShadow = true;
              grp.add(fin);
            }
            for (let floor = 1; floor < data.floors; floor++) {
              const band = new THREE.Mesh(new THREE.BoxGeometry(w.len - 0.8, 0.075, 0.12), M.concrete);
              band.position.set(u, floor * floorH + 0.045, v + side * (w.wid / 2 + 0.02));
              grp.add(band);
            }
          }
        }

        // 女儿墙
        const pw = 0.22, ph = 1.15;
        const mkBar = (cx, cy, len, wid) => {
          const b = new THREE.Mesh(new THREE.BoxGeometry(len, ph, wid), M.white);
          b.position.set(cx, H + ph / 2, cy);
          b.castShadow = true; b.receiveShadow = true;
          grp.add(b);
          const b2 = new THREE.Mesh(new THREE.BoxGeometry(len + 0.12, 0.22, wid + 0.12), M.whiteBright);
          b2.position.set(cx, H + ph, cy);
          grp.add(b2);
        };
        mkBar(u, v - w.wid / 2 + pw / 2, w.len - 0.2, pw);
        mkBar(u, v + w.wid / 2 - pw / 2, w.len - 0.2, pw);
        mkBar(u - w.len / 2 + pw / 2, v, pw, w.wid - 0.4);
        mkBar(u + w.len / 2 - pw / 2, v, pw, w.wid - 0.4);

        // 柱子
        const nCols = Math.max(2, Math.round(w.len / 9));
        for (let k = 0; k <= nCols; k++) {
          const x = u - w.len / 2 + 1.4 + (w.len - 2.8) * k / nCols;
          for (const zz of [v - w.wid / 2 + 0.9, v + w.wid / 2 - 0.9]) {
            const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, floorH, 0.55), M.white);
            col.position.set(x, floorH / 2 + 0.2, zz);
            col.castShadow = true;
            grp.add(col);
          }
        }

        // 屋顶设备
        const nUnits = data.manyUnits ? 14 : 3 + Math.floor(rand() * 4);
        for (let k = 0; k < nUnits; k++) {
          const uw = 1.5 + rand() * 4, ud = 1.2 + rand() * 3, uh = 0.8 + rand() * 1.6;
          const ux = u + (rand() - 0.5) * (w.len - 8);
          const uz = v + (rand() - 0.5) * (w.wid - 7);
          const box = new THREE.Mesh(new THREE.BoxGeometry(uw, uh, ud), data.manyUnits ? M.darkMetal : M.equip);
          box.position.set(ux, H + uh / 2 + 0.1, uz);
          box.castShadow = true;
          grp.add(box);
        }
        if (data.manyUnits) {
          for (let k = 0; k < 6; k++) {
            const fan = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.5, 14), M.equip);
            fan.position.set(u + (rand() - 0.5) * (w.len - 10), H + 0.35, v + (rand() - 0.5) * (w.wid - 6));
            grp.add(fan);
          }
        }
        info.area += w.len * w.wid * data.floors;
      }

      // 连廊 / 楼梯核
      for (const w of (data.links || [])) {
        const [u, v] = L.toLocal(w.c[0], w.c[1], theta);
        const variant = M.facades[(wingIdCounter++) % M.facades.length];
        const link = extrudeMesh(rectShape(u, v, w.len, w.wid, 1.0), (data.floors - 1) * floorH * (w.hRatio || 1), M.roof, variant);
        link.position.y = floorH;
        link.userData.building = info;
        grp.add(link);
        pickables.push(link);
      }
      for (const t of (data.towers || [])) {
        const [u, v] = L.toLocal(t[0], t[1], theta);
        const tw = new THREE.Mesh(new THREE.BoxGeometry(8, H + 2.2, 8), M.white);
        tw.position.set(u, (H + 2.2) / 2, v);
        tw.castShadow = true; tw.receiveShadow = true;
        tw.userData.building = info;
        grp.add(tw);
        pickables.push(tw);
        const twCap = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.4, 8.4), M.whiteBright);
        twCap.position.set(u, H + 2.4, v);
        grp.add(twCap);
      }
      groupObj.add(grp);
      return { grp, info };
    }

    const aGroup = new THREE.Group();
    aGroup.name = 'A区';
    scene.add(aGroup);
    const bGroup = new THREE.Group();
    bGroup.name = 'B区';
    scene.add(bGroup);

    const buildings = [];

    function shapeFromPts(pts) {
      const s = new THREE.Shape();
      s.moveTo(pts[0][0], -pts[0][1]);
      for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], -pts[i][1]);
      s.closePath();
      return s;
    }
    function scaledPts(pts, k) {
      const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
      const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
      return pts.map(p => [cx + (p[0] - cx) * k, cy + (p[1] - cy) * k]);
    }
    function pointInPts(x, y, pts) {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
        if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
      }
      return inside;
    }

    /* ---------- 楼栋标识：楼顶立体金属字 ---------- */
    out.signMats = [];
    function makeSignTex(name, opts) {
      const c = document.createElement('canvas');
      c.width = 1024; c.height = 256;
      const g = c.getContext('2d');
      g.clearRect(0, 0, 1024, 256);
      g.font = '700 170px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const w = g.measureText(name).width;
      const sc = Math.min(1, 900 / w);
      g.save();
      g.translate(512, 132);
      g.scale(sc, sc);
      g.fillStyle = 'rgba(0,0,0,.45)';
      g.fillText(name, 4, 4);
      g.fillStyle = '#ffffff';
      g.fillText(name, 0, 0);
      g.restore();
      const t = new THREE.CanvasTexture(c);
      t.encoding = THREE.sRGBEncoding;
      t.anisotropy = 8;
      return t;
    }
    function costaSignTex() {
      const c = document.createElement('canvas'); c.width = 512; c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = '#5a1c1c'; g.fillRect(0, 0, 512, 128);
      g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 4; g.strokeRect(2, 2, 508, 124);
      g.fillStyle = '#f3efe8';
      g.font = '700 58px "Helvetica Neue",Arial,sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('COSTA COFFEE', 256, 68);
      const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
    }

    function addFacadeSign(rec, theta, name, H) {
      if (!name || rec.pts.length < 3) return;
      const cos = Math.cos(theta), sin = Math.sin(theta);
      const Wp = rec.pts.map(p => [p[0] * cos + p[1] * sin, -p[0] * sin + p[1] * cos]);
      const axisX = (2700 - 2500) * L.S;
      const cxw = Wp.reduce((a, p) => a + p[0], 0) / Wp.length;
      const want = axisX > cxw ? 1 : -1;
      let best = null;
      for (let pass = 0; pass < 2 && !best; pass++) {
        for (let i = 0; i < Wp.length; i++) {
          const a = Wp[i], b = Wp[(i + 1) % Wp.length];
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (len < 8) continue;
          let nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len;
          const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
          if (pointInPts(mx + nx, mz + nz, Wp)) { nx = -nx; nz = -nz; }
          if (pass === 0 && nx * want < 0.55) continue;
          const score = Math.abs(mx - axisX) - len * 0.3;
          if (!best || score < best.score) best = { score, mx, mz, nx, nz, len };
        }
      }
      if (!best) return;
      // 直接贴在最高层外墙上，无红色块、无屋顶立字
      const width = Math.min(best.len * 0.45, 13);
      const height = width * 0.25;
      const mat = new THREE.MeshBasicMaterial({
        map: makeSignTex(name), transparent: true, side: THREE.FrontSide, depthWrite: false,
      });
      mat.toneMapped = false;
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
      sign.position.set(best.mx + best.nx * 0.06, H - 2.1, best.mz + best.nz * 0.06);
      sign.rotation.y = Math.atan2(best.nx, best.nz);
      scene.add(sign);
    }

    // 依据 OSM 真实轮廓生成建筑体量
    function buildPoly(rec, group, theta, opts) {
      opts = opts || {};
      if (rec.off) {
        const o = rec.off;
        rec = Object.assign({}, rec, { pts: rec.pts.map(p => [p[0] + o[0], p[1] + o[1]]) });
      }
      const floorH = 4.2;
      const H = (rec.floors || 6) * floorH;
      const grp = new THREE.Group();
      grp.rotation.y = theta;
      group.add(grp);
      const ax = rec.pts.reduce((a, p) => a + p[0], 0) / rec.pts.length;
      const az = rec.pts.reduce((a, p) => a + p[1], 0) / rec.pts.length;
      const ca = Math.cos(theta), sa = Math.sin(theta);
      const isA1 = rec.id === '1229223186';
      const isA2 = rec.id === '1229223187';
      let desc = opts.desc || '依据 OSM 建筑轮廓复刻的体量：深色玻璃幕墙、架空首层、连续水平白板带与屋顶设备。';
      if (isA1) desc = 'A1：东北角一层设 Costa 咖啡，两个入口分别朝向广场2与东侧花坛；上部为研发办公。';
      if (isA2) desc = 'A2：仅在实际穿越的道路 77 处首层开洞，洞内铺装与柱网，其余墙面保留。';
      const info = {
        id: rec.id,
        name: (HW.NAMES && HW.NAMES[rec.id]) || rec.name,
        kind: rec.kind, floors: rec.floors,
        en: opts.en || '',
        desc,
        area: rec.area || 0,
        anchor: [ax * ca + az * sa, -ax * sa + az * ca],
      };
      addFacadeSign(rec, theta, info.name, H);
      const variant = M.facades[(wingIdCounter++) % M.facades.length];
      const upper = extrudeMesh(shapeFromPts(rec.pts), H - floorH, M.roof, variant);
      upper.position.y = floorH;
      upper.userData.building = info;
      grp.add(upper); pickables.push(upper);
      if (!isA2) {
        const base = extrudeMesh(shapeFromPts(scaledPts(rec.pts, 0.965)), floorH, M.roof, M.storefront);
        base.position.y = 0.15; base.userData.building = info; base.castShadow = false;
        grp.add(base); pickables.push(base);
        const plinth = extrudeMesh(shapeFromPts(scaledPts(rec.pts, 0.99)), 0.4, M.roof, M.concrete);
        grp.add(plinth);
      } else {
        // A2 首层：一层与二层齐平、纹理与其它楼一层一致；
        // 仅道路 77 穿越处开洞，路口两侧加内墙封闭通道；
        // 临水一侧（西侧）首层拆墙留柱。
        const pad = new THREE.Mesh(new THREE.ShapeGeometry(shapeFromPts(scaledPts(rec.pts, 1.0)), 8), M.pavingWarm);
        pad.rotation.x = -Math.PI / 2;
        pad.position.y = 0.018;
        pad.receiveShadow = true;
        grp.add(pad);

        const cth = Math.cos(theta), sth = Math.sin(theta);
        const toLocalP = (q) => { const w = L.pWorld(q[0], q[1]); return [w[0] * cth - w[1] * sth, w[0] * sth + w[1] * cth]; };
        const polyLen = (pts) => { let s2 = 0; for (let i2 = 0; i2 < pts.length - 1; i2++) s2 += Math.hypot(pts[i2 + 1][0] - pts[i2][0], pts[i2 + 1][1] - pts[i2][1]); return s2; };
        // 只取真正穿过本楼的短道路（道路 77）
        const passRoads = [];
        for (const r of (HW.ANN.roads || [])) {
          if ((r.w || 4) > 4.5 || r.bridge) continue;
          const pts = r.pts.map(toLocalP);
          let inside = 0;
          for (let i2 = 0; i2 < pts.length - 1; i2++) {
            for (let t = 0; t <= 1; t += 0.08) {
              const x2 = pts[i2][0] + (pts[i2 + 1][0] - pts[i2][0]) * t;
              const z2 = pts[i2][1] + (pts[i2 + 1][1] - pts[i2][1]) * t;
              if (pointInPts(x2, z2, rec.pts)) inside++;
            }
          }
          if (inside >= 4 && polyLen(pts) < 90) passRoads.push({ r, pts });
        }

        M.storefront.side = THREE.DoubleSide;
        const yB = 0.15, yT = floorH;    // 0.15 → 4.20，与二层无缝
        function wallSeg(a2, b2) {
          const len2 = Math.hypot(b2[0] - a2[0], b2[1] - a2[1]);
          if (len2 < 0.25) return;
          const pos = [a2[0], yB, a2[1], b2[0], yB, b2[1], b2[0], yT, b2[1], a2[0], yT, a2[1]];
          const uv = [0, yB, len2, yB, len2, yT, 0, yT];
          const geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
          geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
          geo.setIndex([0, 1, 2, 0, 2, 3]);
          geo.computeVertexNormals();
          const m = new THREE.Mesh(geo, M.storefront);
          m.castShadow = true;
          grp.add(m);
        }
        function segBoxT(A, B, x0, x1, z0, z1) {
          let t0 = 0, t1 = 1;
          const dx = B[0] - A[0], dz = B[1] - A[1];
          const cl = (pp, q) => {
            if (Math.abs(pp) < 1e-9) return q >= 0;
            const r = q / pp;
            if (pp < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
            else { if (r < t0) return false; if (r < t1) t1 = r; }
            return true;
          };
          if (!cl(-dx, A[0] - x0)) return null;
          if (!cl(dx, x1 - A[0])) return null;
          if (!cl(-dz, A[1] - z0)) return null;
          if (!cl(dz, z1 - A[1])) return null;
          return t1 > t0 ? [t0, t1] : null;
        }
        function addColumn(x2, z2) {
          const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, yT - yB, 0.55), M.white);
          col.position.set(x2, (yB + yT) / 2, z2);
          col.castShadow = true;
          grp.add(col);
        }
        // 周边：西侧临水首层开敞 + 柱；其余边保留，仅道路穿越处留洞
        for (let i2 = 0; i2 < rec.pts.length; i2++) {
          const A = rec.pts[i2], B = rec.pts[(i2 + 1) % rec.pts.length];
          const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
          if (len < 0.5) continue;
          const mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
          let nx = (B[1] - A[1]) / len, nz = -(B[0] - A[0]) / len;
          if (pointInPts(mid[0] + nx * 0.4, mid[1] + nz * 0.4, rec.pts)) { nx = -nx; nz = -nz; }
          // 仅道路 77 西侧、临水的红色区域四面开敞；其余西侧墙面保留
          const Aw = [A[0] * cth + A[1] * sth, -A[0] * sth + A[1] * cth];
          const Bw = [B[0] * cth + B[1] * sth, -B[0] * sth + B[1] * cth];
          const openT = segBoxT(Aw, Bw, 71.0, 81.6, -4, 32);
          const cuts = [];
          for (const pr of passRoads) {
            for (let k = 0; k < pr.pts.length - 1; k++) {
              const C = pr.pts[k], D = pr.pts[k + 1];
              const dx = B[0] - A[0], dz = B[1] - A[1];
              const ex = D[0] - C[0], ez = D[1] - C[1];
              const den = dx * ez - dz * ex;
              if (Math.abs(den) < 1e-9) continue;
              const tt = ((C[0] - A[0]) * ez - (C[1] - A[1]) * ex) / den;
              const uu = ((C[0] - A[0]) * dz - (C[1] - A[1]) * dx) / den;
              if (tt > 0.001 && tt < 0.999 && uu > 0.001 && uu < 0.999) cuts.push(tt);
            }
          }
          const gapT = 1.9 / len;
          const spans = [];
          let prev = 0;
          for (const t of cuts.sort((a2, b2) => a2 - b2)) {
            const t0 = Math.max(0, t - gapT), t1 = Math.min(1, t + gapT);
            if (t0 > prev) spans.push([prev, t0]);
            prev = Math.max(prev, t1);
          }
          if (prev < 1) spans.push([prev, 1]);
          const spans2 = [];
          for (const [ta, tb] of spans) {
            if (!openT) { spans2.push([ta, tb]); continue; }
            if (openT[0] > ta) spans2.push([ta, Math.min(tb, openT[0])]);
            if (openT[1] < tb) spans2.push([Math.max(ta, openT[1]), tb]);
          }
          for (const [ta, tb] of spans2) {
            if ((tb - ta) * len < 0.8) continue;
            wallSeg([A[0] + (B[0] - A[0]) * ta, A[1] + (B[1] - A[1]) * ta],
                    [A[0] + (B[0] - A[0]) * tb, A[1] + (B[1] - A[1]) * tb]);
          }
        }
        // 红色开敞区柱网：四面无墙，仅柱支撑二层
        for (let wx2 = 73.0; wx2 <= 80.6; wx2 += 4.5) {
          for (let wz2 = -2.0; wz2 <= 30.5; wz2 += 6.0) {
            const lx2 = wx2 * cth - wz2 * sth;
            const lz2 = wx2 * sth + wz2 * cth;
            if (pointInPts(lx2, lz2, rec.pts)) addColumn(lx2, lz2);
          }
        }
        // 道路穿越段两侧内墙：封闭通道，与临水开敞段隔开
        for (const pr of passRoads) {
          const rw = pr.r.w || 3;
          for (const side of [-1, 1]) {
            const line = [];
            const pts = pr.pts;
            for (let i2 = 0; i2 < pts.length; i2++) {
              const a2 = pts[Math.max(0, i2 - 1)], b2 = pts[Math.min(pts.length - 1, i2 + 1)];
              let dx = b2[0] - a2[0], dz = b2[1] - a2[1];
              const l2 = Math.hypot(dx, dz) || 1; dx /= l2; dz /= l2;
              line.push([pts[i2][0] - dz * (rw / 2 + 0.35) * side, pts[i2][1] + dx * (rw / 2 + 0.35) * side]);
            }
            for (let i2 = 0; i2 < line.length - 1; i2++) {
              const A3 = line[i2], B3 = line[i2 + 1];
              const NSUB = 12;
              for (let k3 = 0; k3 < NSUB; k3++) {
                const t0 = k3 / NSUB, t1 = (k3 + 1) / NSUB;
                const ax3 = A3[0] + (B3[0] - A3[0]) * t0, az3 = A3[1] + (B3[1] - A3[1]) * t0;
                const bx3 = A3[0] + (B3[0] - A3[0]) * t1, bz3 = A3[1] + (B3[1] - A3[1]) * t1;
                const mx3 = (ax3 + bx3) / 2, mz3 = (az3 + bz3) / 2;
                if (!pointInPts(mx3, mz3, rec.pts)) continue;
                const wmx = mx3 * cth + mz3 * sth, wmz = -mx3 * sth + mz3 * cth;
                if (wmx < 81.6 && wmz > -4 && wmz < 32) continue;
                wallSeg([ax3, az3], [bx3, bz3]);
              }
            }
          }
        }
      }
      if (isA1) {
        const cos2 = Math.cos(theta), sin2 = Math.sin(theta);
        // 首层内收玻璃面（与 base 同一 0.965 轮廓）
        const Wp = scaledPts(rec.pts, 0.965).map(p => [p[0] * cos2 + p[1] * sin2, -p[0] * sin2 + p[1] * cos2]);
        const insideW = (x, z) => {
          let ins = false;
          for (let i = 0, j = Wp.length - 1; i < Wp.length; j = i++) {
            const xi = Wp[i][0], zi = Wp[i][1], xj = Wp[j][0], zj = Wp[j][1];
            if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) ins = !ins;
          }
          return ins;
        };
        const costaGlass = new THREE.MeshStandardMaterial({ color: 0x122420, roughness: 0.35, metalness: 0.2 });
        const costaMaroon = new THREE.MeshStandardMaterial({ color: 0x6e1d1d, roughness: 0.62 });
        const costaTex = costaSignTex();
        // 门的位置来自标注「costa 朝南/朝东的门在这里」
        const doors = (HW.ANN.notes || []).filter(n => /costa/i.test(n.text || ''));
        const placed = [];
        for (const n of doors) {
          const w = L.pWorld(n.pts[0][0], n.pts[0][1]);
          let best = null;
          for (let i = 0; i < Wp.length; i++) {
            const A = Wp[i], B = Wp[(i + 1) % Wp.length];
            const dx = B[0] - A[0], dz = B[1] - A[1];
            const L2 = dx * dx + dz * dz;
            if (L2 < 1e-6) continue;
            const t = Math.max(0, Math.min(1, ((w[0] - A[0]) * dx + (w[1] - A[1]) * dz) / L2));
            const px = A[0] + dx * t, pz = A[1] + dz * t;
            const d = Math.hypot(w[0] - px, w[1] - pz);
            if (!best || d < best.d) best = { d, A, B, px, pz, elen: Math.sqrt(L2) };
          }
          if (!best) continue;
          const { A, B, px, pz, elen } = best;
          const dx = B[0] - A[0], dz = B[1] - A[1];
          let nx = dz / elen, nz = -dx / elen;
          if (insideW(px + nx * 0.3, pz + nz * 0.3)) { nx = -nx; nz = -nz; }
          const panelLen = Math.min(9, elen * 0.5);
          const gg = new THREE.Group();
          gg.position.set(px + nx * 0.04, 0, pz + nz * 0.04);
          gg.rotation.y = Math.atan2(nx, nz);
          const pnl = new THREE.Mesh(new THREE.BoxGeometry(panelLen, 3.05, 0.1), costaGlass);
          pnl.position.y = 1.55; pnl.castShadow = true; gg.add(pnl);
          const band = new THREE.Mesh(new THREE.BoxGeometry(panelLen, 0.72, 0.14), costaMaroon);
          band.position.y = 3.42; gg.add(band);
          const sign = new THREE.Mesh(new THREE.PlaneGeometry(panelLen * 0.72, 0.56),
            new THREE.MeshBasicMaterial({ map: costaTex, transparent: true }));
          sign.position.set(0, 3.42, 0.09); gg.add(sign);
          const frame = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.6, 0.05), M.whiteBright);
          frame.position.set(0, 1.32, 0.07); gg.add(frame);
          const door = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 2.35), costaGlass);
          door.position.set(0, 1.3, 0.1); gg.add(door);
          const aw = new THREE.Mesh(new THREE.BoxGeometry(panelLen * 0.6, 0.07, 0.85), costaMaroon);
          aw.position.set(0, 2.9, 0.48); gg.add(aw);
          scene.add(gg);
          placed.push({ px, pz, nx, nz });
        }
        // 咖啡座：布置在门外侧草坪
        const tableMat = new THREE.MeshStandardMaterial({ color: 0x6b4f33, roughness: 0.8 });
        placed.slice(0, 1).forEach((p) => {
          for (const off of [[3.2, 1.4], [5.6, -0.6]]) {
            const tx = p.px + p.nx * off[0] - p.nz * off[1];
            const tz = p.pz + p.nz * off[0] + p.nx * off[1];
            const top = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 16), tableMat);
            top.position.set(tx, 0.75, tz); scene.add(top);
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.75, 8), M.concrete);
            leg.position.set(tx, 0.38, tz); scene.add(leg);
            for (let k = 0; k < 2; k++) {
              const ch = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), tableMat);
              ch.position.set(tx + (k ? 0.9 : -0.9), 0.23, tz); scene.add(ch);
            }
          }
        });
      }

      // 屋顶设备
      const xs = rec.pts.map(p => p[0]), ys = rec.pts.map(p => p[1]);
      const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
      for (let k = 0; k < 5; k++) {
        let u = 0, v = 0, tries = 0;
        do {
          u = minX + rand() * (maxX - minX);
          v = minY + rand() * (maxY - minY);
          tries++;
        } while (!pointInPts(u, v, rec.pts) && tries < 20);
        if (tries >= 20) continue;
        const uw = 1.6 + rand() * 3.2, ud = 1.4 + rand() * 2.4, uh = 0.8 + rand() * 1.5;
        const box = new THREE.Mesh(new THREE.BoxGeometry(uw, uh, ud), M.equip);
        box.position.set(u, H + uh / 2 + 0.05, v);
        box.castShadow = true;
        grp.add(box);
      }
      return { grp, info };
    }

    // 应用用户标注的建筑偏移（crop 像素 → 局部米）
    function withOffset(rec, theta) {
      const o = HW.ANN && HW.ANN.buildingOffsets && HW.ANN.buildingOffsets[rec.id];
      if (!o) return rec;
      const dx = o[0] * L.S, dz = o[1] * L.S;
      const c = Math.cos(theta), s2 = Math.sin(theta);
      return Object.assign({}, rec, { off: [dx * c - dz * s2, dx * s2 + dz * c] });
    }

    for (const rec of HW.BLD.A) buildings.push(buildPoly(withOffset(rec, L.THETA_A), aGroup, L.THETA_A));
    for (const rec of HW.BLD.B) buildings.push(buildPoly(withOffset(rec, 0), bGroup, 0));
    out.buildings = buildings;

    // ---- 水体（用户标注） ----
    if (HW.ANN && HW.ANN.water) {
      for (const w of HW.ANN.water) addPond({ poly: w.pts }, 0);
    }
    for (const c of bridgeConnectors) addWaterSurface(c.quad, (TER.waterLevel || -1.35) + 0.02);

    // ---- 地下车库入口 / 门岗（用户标注） ----
    (function extras() {
      function centroid(pts) {
        return pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]);
      }
      function longest(pts) {
        let best = 0, a = pts[0], b = pts[0];
        for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
          const d = Math.hypot(pts[j][0] - pts[i][0], pts[j][1] - pts[i][1]);
          if (d > best) { best = d; a = pts[i]; b = pts[j]; }
        }
        return { len: best, a, b };
      }
      function polyArea(pts) {
        let a = 0;
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i], q = pts[(i + 1) % pts.length];
          a += p[0] * q[1] - q[0] * p[1];
        }
        return Math.abs(a) / 2;
      }
      // P 标识
      function pSign() {
        const c = document.createElement('canvas'); c.width = c.height = 128;
        const g = c.getContext('2d');
        g.fillStyle = '#1653a8'; g.fillRect(0, 0, 128, 128);
        g.fillStyle = '#fff'; g.font = 'bold 96px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('P', 64, 70);
        const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
      }
      const signTex = pSign();
      const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.6 });

      // 道路折线（用于判断车库入口临路短边）
      const roadLines = [
        ...L.roads.map(r => r.pts.map(p => L.pWorld(p[0], p[1]))),
        ...((HW.ANN.roads || []).filter(r => (r.w || 0) > 2).map(r => r.pts.map(p => L.pWorld(p[0], p[1])))),
      ];
      const roadDist = (x, z) => {
        let d = 1e9;
        for (const pts of roadLines) d = Math.min(d, polyDist(x, z, pts));
        return d;
      };

      for (const f of (HW.ANN.parking || [])) {
        const pts = f.pts.map(q => L.pWorld(q[0], q[1]));
        if (pts.length < 3) continue;
        // 主方向 = 最长边
        let best = { len: 0, a: null, b: null };
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i], b = pts[(i + 1) % pts.length];
          const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (d > best.len) best = { len: d, a, b };
        }
        if (best.len < 2) continue;
        const ang = Math.atan2(best.b[1] - best.a[1], best.b[0] - best.a[0]);
        const dir = [Math.cos(ang), Math.sin(ang)];
        const nrm = [-Math.sin(ang), Math.cos(ang)];
        const c = centroid(pts);
        const ts = pts.map(p => (p[0] - c[0]) * dir[0] + (p[1] - c[1]) * dir[1]);
        const ns = pts.map(p => (p[0] - c[0]) * nrm[0] + (p[1] - c[1]) * nrm[1]);
        const tMin = Math.min(...ts), tMax = Math.max(...ts);
        const nMin = Math.min(...ns), nMax = Math.max(...ns);
        const len = Math.max(6, tMax - tMin);
        const wid = Math.max(5, nMax - nMin);
        const midMin = [c[0] + dir[0] * tMin, c[1] + dir[1] * tMin];
        const midMax = [c[0] + dir[0] * tMax, c[1] + dir[1] * tMax];
        // 临路的一端作为入口（短边）
        const entranceAtMin = roadDist(midMin[0], midMin[1]) <= roadDist(midMax[0], midMax[1]);
        const origin = entranceAtMin ? midMin : midMax;
        const sign = entranceAtMin ? 1 : -1;
        const gx = dir[0] * sign, gz = dir[1] * sign;
        const grp = new THREE.Group();
        grp.position.set(origin[0], groundAt(origin[0], origin[1]), origin[1]);
        grp.rotation.y = -Math.atan2(gz, gx);

        // 入口段：玻璃雨棚长廊（参考图：白框架 + 玻璃顶/侧墙，沿坡道收低）
        const cw = wid + 1.6;
        const gal = Math.min(12.5, Math.max(8, len));
        const h0 = 3.5, h1 = 2.3;
        M.greenGlass.side = THREE.DoubleSide;
        const fMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.5, metalness: 0.2 });
        const apron = new THREE.Mesh(new THREE.PlaneGeometry(4, cw + 1.6), M.asphalt);
        apron.rotation.x = -Math.PI / 2;
        apron.position.set(-2, 0.03, 0);
        apron.receiveShadow = true;
        grp.add(apron);
        const ramp = new THREE.Mesh(new THREE.PlaneGeometry(gal, wid), M.asphalt);
        ramp.rotation.x = -Math.PI / 2;
        ramp.position.set(gal / 2, 0.05, 0);
        ramp.receiveShadow = true;
        grp.add(ramp);
        // 倾斜玻璃顶
        {
          const pos = [-0.8, h0, cw / 2, gal, h1, cw / 2, gal, h1, -cw / 2, -0.8, h0, -cw / 2];
          const geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
          geo.setIndex([0, 1, 2, 0, 2, 3]);
          geo.computeVertexNormals();
          grp.add(new THREE.Mesh(geo, M.greenGlass));
        }
        // 玻璃侧墙
        for (const side of [-1, 1]) {
          const zz = side * cw / 2;
          const pos = [-0.8, 0.05, zz, gal, 0.05, zz, gal, h1, zz, -0.8, h0, zz];
          const geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
          geo.setIndex([0, 1, 2, 0, 2, 3]);
          geo.computeVertexNormals();
          grp.add(new THREE.Mesh(geo, M.greenGlass));
        }
        // 白色框架：立柱 / 横梁 / 顶梁
        const NP = 4;
        for (let k = 0; k <= NP; k++) {
          const x = -0.8 + (gal + 0.8) * k / NP;
          const hh = h0 + (h1 - h0) * (x + 0.8) / (gal + 0.8);
          for (const zz of [cw / 2, -cw / 2]) {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, hh, 0.12), fMat);
            post.position.set(x, hh / 2, zz);
            post.castShadow = true;
            grp.add(post);
          }
          const cross = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, cw), fMat);
          cross.position.set(x, hh, 0);
          grp.add(cross);
        }
        for (const zz of [cw / 2, -cw / 2]) {
          const beam = new THREE.Mesh(new THREE.BoxGeometry(gal + 0.8, 0.12, 0.12), fMat);
          beam.position.set((-0.8 + gal) / 2, (h0 + h1) / 2 + 0.06, zz);
          beam.rotation.z = Math.atan2(h1 - h0, gal + 0.8);
          grp.add(beam);
        }
        // 尽头暗洞口
        const mouth = new THREE.Mesh(new THREE.PlaneGeometry(wid, h1 - 0.1), new THREE.MeshStandardMaterial({ color: 0x0a0d0f, roughness: 1 }));
        mouth.position.set(gal - 0.03, (h1 - 0.1) / 2 + 0.05, 0);
        mouth.rotation.y = -Math.PI / 2;
        grp.add(mouth);
        // 标识牌：车库出口 严禁驶入
        {
          const cvs = document.createElement('canvas'); cvs.width = 512; cvs.height = 256;
          const cg = cvs.getContext('2d');
          cg.fillStyle = '#1c5aa8'; cg.fillRect(0, 0, 512, 256);
          cg.strokeStyle = '#ffffff'; cg.lineWidth = 10; cg.strokeRect(10, 10, 492, 236);
          cg.fillStyle = '#ffffff';
          cg.font = '700 64px "PingFang SC","Microsoft YaHei",sans-serif';
          cg.textAlign = 'left'; cg.textBaseline = 'middle';
          cg.fillText('车库出口', 40, 86);
          cg.fillText('严禁驶入', 40, 166);
          cg.font = '400 26px Arial';
          cg.fillText('CAR PARK    NO ENTERING', 40, 224);
          const t = new THREE.CanvasTexture(cvs); t.encoding = THREE.sRGBEncoding;
          const board = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }));
          board.position.set(-0.94, 2.15, -(cw / 2 - 1.3));
          board.rotation.y = -Math.PI / 2;
          grp.add(board);
        }
        // 地面 P
        const floorSign = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), signMat);
        floorSign.rotation.x = -Math.PI / 2;
        floorSign.position.set(-2.6, 0.04, 0);
        grp.add(floorSign);
        scene.add(grp);
      }

      const GATE_INFO_T = [
        { x: -155.1, z: -311.1, letter: 'A', zh: '北门', en: 'North Gate', area: 'A区' },
        { x: -191.0, z: -91.7, letter: 'A', zh: '西门', en: 'West Gate', area: 'A区' },
        { x: 158.6, z: -290.0, letter: 'A', zh: '东二门', en: 'East Gate 2', area: 'A区' },
        { x: 223.1, z: -85.4, letter: 'A', zh: '东门', en: 'East Gate', area: 'A区' },
        { x: 85.8, z: 136.8, letter: 'A', zh: '南门', en: 'South Gate', area: 'A区' },
        { x: 78.9, z: 204.3, letter: 'B', zh: '北门', en: 'North Gate', area: 'B区' },
        { x: 235.2, z: 334.8, letter: 'B', zh: '东门', en: 'East Gate', area: 'B区' },
        { x: -53.1, z: 368.6, letter: 'B', zh: '西门', en: 'West Gate', area: 'B区' },
      ];
      function gateInfoAt(x, z) {
        let best = null;
        for (const g of GATE_INFO_T) {
          const d = Math.hypot(g.x - x, g.z - z);
          if (!best || d < best.d) best = Object.assign({ d }, g);
        }
        return best;
      }
      function gateSignTexT(letter, zh, en, area) {
        const c = document.createElement('canvas'); c.width = 512; c.height = 1024;
        const g = c.getContext('2d');
        g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, 512, 1024);
        g.strokeStyle = '#d9d5cb'; g.lineWidth = 6; g.strokeRect(3, 3, 506, 1018);
        g.fillStyle = '#cf1f24';
        for (let i = 0; i < 8; i++) {
          const a = i / 8 * Math.PI * 2;
          g.save(); g.translate(88, 92); g.rotate(a);
          g.beginPath(); g.ellipse(0, -28, 10, 24, 0, 0, Math.PI * 2); g.fill();
          g.restore();
        }
        g.font = '700 150px Arial'; g.textAlign = 'left'; g.textBaseline = 'middle';
        g.fillText(letter, 160, 96);
        g.fillStyle = '#1d2328';
        g.font = '600 108px "PingFang SC","Microsoft YaHei",sans-serif';
        g.fillText(zh, 40, 330);
        g.fillStyle = '#6b7178';
        g.font = '500 40px "PingFang SC","Microsoft YaHei",sans-serif';
        g.fillText(area || '', 42, 282);
        g.fillStyle = '#3a4148';
        g.font = '400 38px "Helvetica Neue",Arial,sans-serif';
        g.fillText(en, 42, 410);
        g.strokeStyle = '#cf1f24'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(40, 470); g.lineTo(470, 470); g.stroke();
        g.fillStyle = '#6b7178';
        g.font = '400 34px "PingFang SC","Microsoft YaHei",sans-serif';
        g.fillText('华为武汉基地', 42, 900);
        g.font = '400 30px "Helvetica Neue",Arial,sans-serif';
        g.fillText('HUAWEI WUHAN', 42, 946);
        g.font = '400 30px "PingFang SC","Microsoft YaHei",sans-serif';
        g.fillText('九峰三路', 42, 990);
        const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
      }

      for (const f of (HW.ANN.gate || [])) {
        const pts = f.pts.map(q => L.pWorld(q[0], q[1]));
        if (pts.length < 3) continue;
        const c = centroid(pts);
        const toShape = (P) => {
          const sh = new THREE.Shape();
          sh.moveTo(P[0][0], -P[0][1]);
          for (let i = 1; i < P.length; i++) sh.lineTo(P[i][0], -P[i][1]);
          sh.closePath();
          return sh;
        };
        // 标注范围为门岗广场铺装
        const apron = new THREE.Mesh(new THREE.ShapeGeometry(toShape(pts), 8), M.pavingWarm);
        apron.rotation.x = -Math.PI / 2;
        apron.position.y = 0.035;
        apron.receiveShadow = true;
        scene.add(apron);
        // 岗亭主体（缩小布置在标注范围内）
        const boothPts = scaledPts(pts, 0.80);
        const body = extrudeMesh(toShape(boothPts), 3.0, M.invisible, M.storefront);
        body.position.y = 0.15;
        body.castShadow = true;
        scene.add(body);
        const plinth = extrudeMesh(toShape(scaledPts(pts, 0.85)), 0.22, M.roof, M.concrete);
        plinth.position.y = 0;
        scene.add(plinth);
        // 白色平屋面（略挑出岗亭）
        const roofPts = scaledPts(pts, 0.90);
        const roof = new THREE.Mesh(new THREE.ShapeGeometry(toShape(roofPts), 8), M.whiteBright);
        roof.rotation.x = -Math.PI / 2;
        roof.position.y = 3.25;
        roof.receiveShadow = true;
        scene.add(roof);
        const fascia = extrudeMesh(toShape(roofPts), 0.25, M.whiteBright, M.whiteBright);
        fascia.position.y = 3.0;
        scene.add(fascia);
        // 道闸：选离道路最近的边
        let bestEdge = { d: 1e9, a: pts[0], b: pts[1] };
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i], b = pts[(i + 1) % pts.length];
          const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
          const d = roadDist(mx, mz);
          if (d < bestEdge.d) bestEdge = { d, a, b };
        }
        const mx = (bestEdge.a[0] + bestEdge.b[0]) / 2;
        const mz = (bestEdge.a[1] + bestEdge.b[1]) / 2;
        const eang = Math.atan2(bestEdge.b[1] - bestEdge.a[1], bestEdge.b[0] - bestEdge.a[0]);
        const armLen = 4.6;
        const armMat = new THREE.MeshStandardMaterial({ color: 0xe9e5db, roughness: 0.5 });
        const arm = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.14, 0.14), armMat);
        arm.position.set(mx + Math.cos(eang) * armLen / 2, 1.12, mz + Math.sin(eang) * armLen / 2);
        arm.rotation.y = -eang;
        scene.add(arm);
        for (let k = 0; k < 4; k++) {
          const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.16), new THREE.MeshStandardMaterial({ color: 0xc43a2c, roughness: 0.5 }));
          stripe.position.set(
            mx + Math.cos(eang) * (0.9 + k * 1.05),
            1.12,
            mz + Math.sin(eang) * (0.9 + k * 1.05)
          );
          stripe.rotation.y = -eang;
          scene.add(stripe);
        }
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.15, 8), M.concrete);
        post.position.set(mx + Math.cos(eang) * 0.3, 0.58, mz + Math.sin(eang) * 0.3);
        scene.add(post);
        // 门牌：门岗朝外道路一面墙前落地（A区南门单独放在朝南墙的靠西端）
        {
          const nm = gateInfoAt(c[0], c[1]);
          const wallPts = scaledPts(pts, 0.80);
          function buildSign(sx, sz, nx, nz) {
            const sg = new THREE.Group();
            sg.position.set(sx + nx * 0.12, 0, sz + nz * 0.12);
            sg.rotation.y = Math.atan2(nx, nz);
            scene.add(sg);
            const base = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.16, 0.5), M.concrete);
            base.position.y = 0.08; base.receiveShadow = true; sg.add(base);
            const body = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.35, 0.12), M.whiteBright);
            body.position.y = 0.16 + 1.175; body.castShadow = true; sg.add(body);
            const tex2 = gateSignTexT(nm.letter, nm.zh, nm.en, nm.area);
            const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 2.2), new THREE.MeshBasicMaterial({ map: tex2 }));
            pl.position.set(0, 0.16 + 1.175, 0.065); sg.add(pl);
          }
          if (nm.zh === '南门' && nm.area === 'A区') {
            // 朝南那面墙，靠西端
            let bestE = null;
            for (let i = 0; i < wallPts.length; i++) {
              const A = wallPts[i], B = wallPts[(i + 1) % wallPts.length];
              let ex = B[0] - A[0], ez = B[1] - A[1];
              const len = Math.hypot(ex, ez) || 1; ex /= len; ez /= len;
              let nx = -ez, nz = ex;
              const mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
              if (nx * (c[0] - mid[0]) + nz * (c[1] - mid[1]) > 0) { nx = -nx; nz = -nz; }
              if (!bestE || nz > bestE.nz) bestE = { A, B, nx, nz, ex, ez };
            }
            if (bestE) {
              const west = bestE.A[0] <= bestE.B[0] ? bestE.A : bestE.B;
              const other = west === bestE.A ? bestE.B : bestE.A;
              let dx = other[0] - west[0], dz = other[1] - west[1];
              const l = Math.hypot(dx, dz) || 1;
              const inLen = Math.min(1.2, l * 0.35);
              buildSign(west[0] + dx / l * inLen, west[1] + dz / l * inLen, bestE.nx, bestE.nz);
            }
          } else {
            // 其它门：恢复原逻辑，朝外道路一侧、靠闸机端
            let ext = null;
            for (const r of L.roads) for (let i = 0; i < r.pts.length - 1; i++) {
              const A = L.pWorld(r.pts[i][0], r.pts[i][1]), B = L.pWorld(r.pts[i + 1][0], r.pts[i + 1][1]);
              const vx = B[0] - A[0], vz = B[1] - A[1];
              const len = Math.hypot(vx, vz) || 1;
              const t = Math.max(0, Math.min(1, ((c[0] - A[0]) * vx + (c[1] - A[1]) * vz) / (len * len)));
              const px = A[0] + vx * t, pz = A[1] + vz * t;
              const d = Math.hypot(c[0] - px, c[1] - pz);
              if (!ext || d < ext.d) ext = { d, x: px, z: pz };
            }
            if (ext) {
              let we = null;
              for (let i = 0; i < wallPts.length; i++) {
                const A = wallPts[i], B = wallPts[(i + 1) % wallPts.length];
                const mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
                const d = Math.hypot(mid[0] - ext.x, mid[1] - ext.z);
                if (!we || d < we.d) we = { A, B, mid, d };
              }
              if (we) {
                let bx = mx, bz = mz;
                const gatesP = (window.HW_PROPS || []).filter(gp => gp.type === 'gate');
                let bg = null;
                for (const gp of gatesP) {
                  const dd = Math.hypot(gp.x - c[0], gp.z - c[1]);
                  if (!bg || dd < bg.d) bg = { d: dd, x: gp.x, z: gp.z };
                }
                if (bg && bg.d < 70) { bx = bg.x; bz = bg.z; }
                const dA = Math.hypot(we.A[0] - bx, we.A[1] - bz);
                const dB = Math.hypot(we.B[0] - bx, we.B[1] - bz);
                const P = dA < dB ? we.A : we.B, Q = dA < dB ? we.B : we.A;
                let ex0 = Q[0] - P[0], ez0 = Q[1] - P[1];
                const l0 = Math.hypot(ex0, ez0) || 1; ex0 /= l0; ez0 /= l0;
                const inLen = Math.min(1.1, l0 * 0.35);
                let nx = ext.x - we.mid[0], nz = ext.z - we.mid[1];
                const ln = Math.hypot(nx, nz) || 1; nx /= ln; nz /= ln;
                buildSign(P[0] + ex0 * inLen, P[1] + ez0 * inLen, nx, nz);
              }
            }
          }
        }
      }
    })();

    // ---- A4 餐厅（OSM 轮廓 + 屋顶平台 + 采光穹顶） ----
    (function conference() {
      const rec = withOffset(HW.BLD.CONF, L.THETA_A);
      const theta = L.THETA_A;
      const grp = new THREE.Group();
      grp.rotation.y = theta;
      aGroup.add(grp);
      const H = 17.4;
      const cax = rec.pts.reduce((a, p) => a + p[0], 0) / rec.pts.length;
      const caz = rec.pts.reduce((a, p) => a + p[1], 0) / rec.pts.length;
      const cca = Math.cos(theta), csa = Math.sin(theta);
      const info = {
        id: rec.id, name: (HW.NAMES && HW.NAMES[rec.id]) || 'A4(餐厅)', kind: '餐厅', floors: 3, en: 'A4 Dining Hall',
        desc: '白色盾形壳体屋面的餐厅，覆于通透的玻璃大厅之上；屋面设米色观景平台、青绿色圆形采光穹顶与东西向采光带。',
        area: rec.area,
        anchor: [cax * cca + caz * csa, -cax * csa + caz * cca],
      };
      addFacadeSign(rec, theta, info.name, H);
      const apron = new THREE.Mesh(new THREE.ShapeGeometry(shapeFromPts(scaledPts(rec.pts, 1.16)), 10), M.pavingWarm);
      apron.rotation.x = -Math.PI / 2; apron.position.y = 0.03; apron.receiveShadow = true;
      grp.add(apron);
      const lobby = extrudeMesh(shapeFromPts(scaledPts(rec.pts, 0.955)), H - 1.8, M.invisible, M.storefront);
      lobby.position.y = 0.2; lobby.userData.building = info;
      grp.add(lobby); pickables.push(lobby);
      const roof = extrudeMesh(shapeFromPts(rec.pts), 1.8, M.whiteBright, M.whiteBright);
      roof.position.y = H - 1.8; roof.userData.building = info;
      grp.add(roof); pickables.push(roof);
      // 屋顶平台（米色椭圆）
      const [tu, tv] = L.toLocal(2985, 2242, theta);
      const terrace = new THREE.Mesh(new THREE.CircleGeometry(1, 56),
        new THREE.MeshStandardMaterial({ map: tex.pavingWarm, color: 0xb9ab8e, roughness: 0.92 }));
      terrace.scale.set(27.5, 20.5, 1);
      terrace.rotation.x = -Math.PI / 2;
      terrace.rotation.z = -0.16;
      terrace.position.set(tu, H + 0.02, tv);
      grp.add(terrace);
      // 圆形采光穹顶
      const [ou, ov] = L.toLocal(3005, 2352, theta);
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(11.2, 11.2, 0.8, 48), M.white);
      ring.position.set(ou, H + 0.35, ov); grp.add(ring);
      const oc = new THREE.Mesh(new THREE.CylinderGeometry(10.2, 10.2, 0.95, 48), M.glassRoof);
      oc.position.set(ou, H + 0.42, ov); grp.add(oc);
      // 屋面采光带
      for (const rib of [
        [[2890, 2202], [3122, 2194], [3126, 2212], [2894, 2220]],
        [[2900, 2540], [3150, 2546], [3150, 2564], [2900, 2558]],
      ]) {
        const sh = new THREE.Shape();
        rib.forEach((p, i) => { const [a, b] = L.toLocal(p[0], p[1], theta); i ? sh.lineTo(a, -b) : sh.moveTo(a, -b); });
        sh.closePath();
        const sk = new THREE.Mesh(new THREE.ShapeGeometry(sh), M.glassRoof);
        sk.rotation.x = -Math.PI / 2; sk.position.y = H + 0.03;
        grp.add(sk);
      }
      buildings.push({ grp, info });
    })();

    // ---- B3 餐厅（弧形环带，按真实院落几何，开口朝东） ----
    (function crescent() {
      const S = L.S;
      const cxp = 2480, cyp = 3760;              // 院落中心（像素）
      const rO = 178 * S, rI = 98 * S;           // 外/内半径（米）
      const aStart = 80 * Math.PI / 180;         // 实体起点（南侧）
      const aSpan = 215 * Math.PI / 180;         // 实体弧长
      const [cx, cz] = L.toLocal(cxp, cyp, 0);
      const a0 = -aStart, a1 = -(aStart + aSpan);
      const grp = new THREE.Group();
      bGroup.add(grp);
      const cresId = (HW.BLD.CRESC && HW.BLD.CRESC.id) || 'CRESC';
      const info = {
        id: cresId, name: (HW.NAMES && HW.NAMES[cresId]) || 'B3(餐厅)', kind: '餐厅', floors: 3, en: 'B3 Dining Hall',
        desc: 'B 区西侧的弧形餐厅，环抱内院与水景；白色环带屋面与弧形采光带。',
        area: 5200,
        anchor: [cx, cz],
      };
      function annulus(ro, ri) {
        const s2 = new THREE.Shape();
        s2.absarc(cx, -cz, ro, a1, a0, false);
        s2.absarc(cx, -cz, ri, a0, a1, true);
        s2.closePath();
        return s2;
      }
      // 首层玻璃
      const base = extrudeMesh(annulus(rO - 2.4, rI + 2.0), 4.0, M.invisible, M.storefront);
      base.position.y = 0.15;
      base.userData.building = info;
      grp.add(base); pickables.push(base);
      // 白色环带主体
      const body = extrudeMesh(annulus(rO, rI), 9.6, M.roof2, M.white);
      body.position.y = 4.2;
      body.userData.building = info;
      grp.add(body); pickables.push(body);
      // 屋面
      const roof = extrudeMesh(annulus(rO, rI), 0.8, M.roof2, M.whiteBright);
      roof.position.y = 13.8;
      grp.add(roof);
      // 弧形采光带
      const sk0 = aStart + aSpan * 0.18, skSpan = aSpan * 0.62;
      for (const [r0, r1] of [[rI + 6.5, rI + 9.0], [rO - 12.0, rO - 9.0], [rO - 5.5, rO - 3.0]]) {
        const sh = new THREE.Shape();
        sh.absarc(cx, -cz, r1, -(sk0 + skSpan), -sk0, false);
        sh.absarc(cx, -cz, r0, -sk0, -(sk0 + skSpan), true);
        sh.closePath();
        const sk = new THREE.Mesh(new THREE.ShapeGeometry(sh, 30), M.greenGlass);
        sk.rotation.x = -Math.PI / 2;
        sk.position.y = 14.62;
        grp.add(sk);
      }
      // 内院抬高 0.45m，东侧三级台阶
      const courtBase = new THREE.Mesh(new THREE.CylinderGeometry(rI - 1.0, rI - 1.05, 0.45, 48), M.pavingWarm);
      courtBase.position.set(cx, 0.225, cz);
      courtBase.receiveShadow = true;
      grp.add(courtBase);
      const court = new THREE.Mesh(new THREE.CircleGeometry(rI - 1.0, 48), M.pavingWarm);
      court.rotation.x = -Math.PI / 2;
      court.position.set(cx, 0.455, cz);
      grp.add(court);
      const stepA = -32 * Math.PI / 180, stepB = 32 * Math.PI / 180;
      function stepRing(ro, ri, hgt) {
        const sh = new THREE.Shape();
        sh.absarc(cx, -cz, ro, -stepB, -stepA, false);
        sh.absarc(cx, -cz, ri, -stepA, -stepB, true);
        sh.closePath();
        const m = extrudeMesh(sh, hgt, M.pavingWarm, M.pavingWarm);
        m.position.y = 0;
        grp.add(m);
      }
      stepRing(rI + 2, rI + 3, 0.15);
      stepRing(rI + 1, rI + 2, 0.30);
      stepRing(rI - 1, rI + 1, 0.45);
      for (const [dx, dz, ss] of [[-8, 4, 0.95], [6, -6, 0.85], [2, 9, 0.75], [-2, -8, 0.7]]) {
        treeSpots.push({ x: cx + dx, z: cz + dz, kind: 'broad', s: ss });
      }
      buildings.push({ grp, info });
    })();

    /* ---------- 门楼 / 标识 ---------- */
    function gateHouse(px, py, theta, rot, label) {
      const [x, z] = L.toWorld(px, py, theta);
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = rot || 0;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(18, 0.6, 6.5), M.whiteBright);
      roof.position.y = 4.2; roof.castShadow = true;
      g.add(roof);
      const post = new THREE.BoxGeometry(0.5, 4.2, 0.5);
      for (const [ax, az] of [[-7.5, -2.4], [7.5, -2.4], [-7.5, 2.4], [7.5, 2.4]]) {
        const p = new THREE.Mesh(post, M.steel || M.concrete);
        p.position.set(ax, 2.1, az); g.add(p);
      }
      const booth = new THREE.Mesh(new THREE.BoxGeometry(5, 3.2, 3.2), M.storefront);
      booth.position.set(8.5, 1.6, 0); g.add(booth);
      const boothRoof = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.4, 3.8), M.whiteBright);
      boothRoof.position.set(8.5, 3.4, 0); g.add(boothRoof);
      // 标识墙
      const signMat = new THREE.MeshStandardMaterial({ map: tex.sign, roughness: 0.6 });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(16, 4), signMat);
      sign.position.set(-13, 2.6, -4);
      sign.rotation.y = 0.0;
      g.add(sign);
      scene.add(g);
    }

    /* ---------- 有轨电车与铁路走廊 ---------- */
    (function tram() {
      const runs = L.tram.map(run => run.map(p => L.pWorld(p[0], p[1])));
      const pts = runs.reduce((a, b) => (b.length > a.length ? b : a), runs[0]);
      // 轨道基床
      scene.add(ribbon(pts, 8.5, 0.02, new THREE.MeshStandardMaterial({ color: 0x6f7369, roughness: 1 }), 10));
      // 双轨
      scene.add(ribbon(offsetPolyline(pts, 0.72), 0.14, 0.06, M.rail, 4));
      scene.add(ribbon(offsetPolyline(pts, -0.72), 0.14, 0.06, M.rail, 4));
      // 轨枕
      const tieGeo = new THREE.BoxGeometry(2.4, 0.08, 0.22);
      const tieMat = new THREE.MeshStandardMaterial({ color: 0x5c5f60, roughness: 1 });
      const tiePositions = [];
      let acc = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
        let t = 0;
        while (t < segLen) {
          const x = a[0] + (b[0] - a[0]) * t / segLen;
          const z = a[1] + (b[1] - a[1]) * t / segLen;
          tiePositions.push({ x, z, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) });
          t += 0.75;
        }
      }
      const ties = new THREE.InstancedMesh(tieGeo, tieMat, tiePositions.length);
      const dummy = new THREE.Object3D();
      tiePositions.forEach((p, i) => {
        dummy.position.set(p.x, 0.055, p.z);
        dummy.rotation.y = -p.ang;
        dummy.updateMatrix();
        ties.setMatrixAt(i, dummy.matrix);
      });
      scene.add(ties);
      // 接触网杆
      const poleMat = M.concrete;
      const poles = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const n = Math.floor(len / 30);
        for (let k = 0; k < n; k++) {
          const t = k / Math.max(1, n);
          poles.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t });
        }
      }
      const poleGeo = new THREE.CylinderGeometry(0.12, 0.16, 7.2, 8);
      const poleMesh = new THREE.InstancedMesh(poleGeo, poleMat, poles.length);
      poles.forEach((p, i) => {
        dummy.position.set(p.x, 3.6, p.z);
        dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
        poleMesh.setMatrixAt(i, dummy.matrix);
      });
      scene.add(poleMesh);
      // 电车车辆
      const car = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const body = new THREE.Mesh(new THREE.BoxGeometry(2.65, 2.9, 11.5), M.tramBody);
        body.position.z = (i - 1) * 11.9;
        car.add(body);
        const win = new THREE.Mesh(new THREE.BoxGeometry(2.68, 1.15, 10.6), M.tramGlass);
        win.position.set(0, 0.45, (i - 1) * 11.9);
        car.add(win);
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.69, 0.28, 11.0), M.tramStripe);
        stripe.position.set(0, -0.55, (i - 1) * 11.9);
        car.add(stripe);
        const nose = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.0, 1.2), M.tramBody);
        if (i === 0) { nose.position.z = -12.6; car.add(nose); }
        if (i === 2) { nose.position.set(0, 0, 12.6); car.add(nose); }
      }
      car.position.y = 1.6;
      scene.add(car);
      car.visible = false;
      out.tram = { car, pts };
    })();

    /* ---------- 园区路灯 / 庭院灯 / 监控（按常识自动布置 + 标注点位） ---------- */
    (function campusFixtures() {
      const toW = (p) => L.pWorld(p[0], p[1]);
      const rotP = (rec, th) => { const c = Math.cos(th), s2 = Math.sin(th); return rec.pts.map(p => [p[0] * c + p[1] * s2, -p[0] * s2 + p[1] * c]); };
      const bPolys = [...HW.BLD.A.map(r => rotP(r, L.THETA_A)), ...HW.BLD.B.map(r => rotP(r, 0))];
      if (HW.BLD.CONF) bPolys.push(rotP(HW.BLD.CONF, L.THETA_A));
      const wPolys = (HW.ANN.water || []).map(w => w.pts.map(toW));
      const gPolys = [...(HW.ANN.gate || []), ...(HW.ANN.parking || [])].map(f => f.pts.map(toW));
      const propGates = (window.HW_PROPS || []).filter(p => p.type === 'gate' || p.type === 'pedGates' || p.type === 'roundabout');
      const near = (x, z, pts, m) => {
        if (pointInPts(x, z, pts)) return true;
        for (let i = 0; i < pts.length; i++) if (pointSegDist(x, z, pts[i], pts[(i + 1) % pts.length]) < m) return true;
        return false;
      };
      const campusRoads = (HW.ANN.roads || []).filter(r => !r.bridge).map(r => ({ w: r.w || 2, pts: r.pts.map(toW) }));
      const cityRoads = L.roads.map(r => ({ w: r.w || 14, pts: r.pts.map(toW) }));
      const allRoads = [...campusRoads, ...cityRoads];
      const cc = L.pWorld(2480, 3760), rI = 98 * L.S, rO = 178 * L.S;
      function okSpot(x, z) {
        for (const p of bPolys) if (near(x, z, p, 1.5)) return false;
        for (const p of wPolys) if (near(x, z, p, 0.8)) return false;
        for (const p of gPolys) if (near(x, z, p, 0.8)) return false;
        for (const r of allRoads) if (polyDist(x, z, r.pts) < r.w / 2 + 0.3) return false;
        const dx = x - cc[0], dz = z - cc[1], d = Math.hypot(dx, dz);
        let a = Math.atan2(dz, dx) * 180 / Math.PI; if (a < 0) a += 360;
        if (d > rI - 1 && d < rO + 1 && a > 76 && a < 299) return false;
        return true;
      }
      function nearestRoadPt(x, z) {
        let best = null;
        for (const r of allRoads) {
          for (let i = 0; i < r.pts.length - 1; i++) {
            const a = r.pts[i], b = r.pts[i + 1];
            const vx = b[0] - a[0], vz = b[1] - a[1];
            const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz || 1)));
            const px = a[0] + vx * t, pz = a[1] + vz * t, d = Math.hypot(x - px, z - pz);
            if (!best || d < best.d) best = { d, x: px, z: pz };
          }
        }
        return best;
      }
      const dirTo = (x, z, tx, tz) => { const l = Math.hypot(tx - x, tz - z) || 1; return [(tx - x) / l, (tz - z) / l]; };
      const used = [];
      const tooClose = (x, z, d) => used.some(u => Math.hypot(u[0] - x, u[1] - z) < d);
      function along(pts, off, step, start, fn) {
        const o = offsetPolyline(pts, off);
        const sg = Math.sign(off);
        let carry = start;
        for (let i = 0; i < o.length - 1; i++) {
          const a = o[i], b = o[i + 1];
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (len < 0.01) continue;
          const tx = (b[0] - a[0]) / len, tz = (b[1] - a[1]) / len;
          let t = carry;
          while (t < len) { fn(a[0] + tx * t, a[1] + tz * t, sg * tz, -sg * tx); t += step; }
          carry = t - len;
        }
      }

      const lamps = [], bollards = [], cams = [];
      // 车行道：双侧交错高杆路灯；人行道：单侧庭院灯
      for (const r of campusRoads) {
        if (r.w > 2.05) {
          for (const side of [1, -1]) {
            along(r.pts, side * (r.w / 2 + 1.0), 28, side > 0 ? 6 : 20, (x, z, dx, dz) => {
              if (okSpot(x, z) && !tooClose(x, z, 12)) { lamps.push({ x, z, dx, dz }); used.push([x, z]); }
            });
          }
        } else {
          along(r.pts, r.w / 2 + 0.55, 16, 5, (x, z) => {
            if (okSpot(x, z) && !tooClose(x, z, 7)) { bollards.push({ x, z }); used.push([x, z]); }
          });
        }
      }
      // 标注的路灯点位
      for (const f of (HW.ANN.lamp || [])) {
        const [x, z] = toW(f.pts[0]);
        const n = nearestRoadPt(x, z);
        const [dx, dz] = n ? dirTo(x, z, n.x, n.z) : [1, 0];
        lamps.push({ x, z, dx, dz });
      }

      // 监控：门岗 / 车库入口
      const camUsed = [];
      const camOk = (x, z, d) => !camUsed.some(u => Math.hypot(u[0] - x, u[1] - z) < d);
      for (const pts of gPolys) {
        const c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]);
        let bestV = null;
        for (const v of pts) {
          const n = nearestRoadPt(v[0], v[1]);
          if (n && (!bestV || n.d < bestV.d)) bestV = { d: n.d, v };
        }
        if (!bestV) continue;
        const [ox, oz] = dirTo(c[0], c[1], bestV.v[0], bestV.v[1]);
        const x = bestV.v[0] + ox * 1.5, z = bestV.v[1] + oz * 1.5;
        const [dx, dz] = dirTo(x, z, c[0], c[1]);
        cams.push({ x, z, dx, dz }); camUsed.push([x, z]);
      }
      // 监控：园区路口（车行道端点接入其它道路处）
      for (const r of campusRoads) {
        if (r.w <= 2.05) continue;
        for (const end of [r.pts[0], r.pts[r.pts.length - 1]]) {
          const isJunction = allRoads.some(o => o !== r && polyDist(end[0], end[1], o.pts) < o.w / 2 + 1.5);
          if (!isJunction) continue;
          for (const [ax, az] of [[4.5, 4.5], [-4.5, 4.5], [4.5, -4.5], [-4.5, -4.5]]) {
            const x = end[0] + ax, z = end[1] + az;
            if (okSpot(x, z) && camOk(x, z, 30)) {
              const [dx, dz] = dirTo(x, z, end[0], end[1]);
              cams.push({ x, z, dx, dz }); camUsed.push([x, z]);
              break;
            }
          }
        }
      }
      // 监控：围墙沿线（内退 3m，每约 70m）
      for (const [site, th] of [[L.siteA, L.THETA_A], [L.siteB, 0]]) {
        const W = site.map(p => L.toWorld(p[0], p[1], th));
        const cen = W.reduce((a, p) => [a[0] + p[0] / W.length, a[1] + p[1] / W.length], [0, 0]);
        for (let i = 0; i < W.length; i++) {
          const a = W[i], b = W[(i + 1) % W.length];
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const ex = (b[0] - a[0]) / (len || 1), ez = (b[1] - a[1]) / (len || 1);
          for (let t = 20; t < len - 10; t += 70) {
            let x = a[0] + ex * t, z = a[1] + ez * t;
            const [ix, iz] = dirTo(x, z, cen[0], cen[1]);
            x += ix * 3; z += iz * 3;
            if (okSpot(x, z) && camOk(x, z, 25)) { cams.push({ x, z, dx: ex, dz: ez }); camUsed.push([x, z]); }
          }
        }
      }
      // 标注的监控点位
      for (const f of (HW.ANN.camera || [])) {
        const [x, z] = toW(f.pts[0]);
        const n = nearestRoadPt(x, z);
        const [dx, dz] = n ? dirTo(x, z, n.x, n.z) : [1, 0];
        cams.push({ x, z, dx, dz });
      }

      // ---- 生成几何（实例化） ----
      const d = new THREE.Object3D();
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x50565c, roughness: 0.45, metalness: 0.7 });
      const headMat = new THREE.MeshStandardMaterial({ color: 0xe6e2d6, roughness: 0.5, emissive: 0xffd59a, emissiveIntensity: 0 });
      const bollMat = new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.5, emissive: 0xffcf8a, emissiveIntensity: 0 });
      out.extraLampMats = [headMat, bollMat];
      out.extraGlow = [];
      function glowPts(arr, size) {
        if (!arr.length) return;
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
        const m = new THREE.PointsMaterial({ map: tex.glow, size, transparent: true, opacity: 0, depthWrite: false,
          blending: THREE.AdditiveBlending, sizeAttenuation: true, color: 0xffc882 });
        const pts = new THREE.Points(g, m);
        scene.add(pts);
        out.extraGlow.push(pts);
      }
      if (lamps.length) {
        const P = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.1, 6, 6), poleMat, lamps.length);
        const A = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.07, 0.07), poleMat, lamps.length);
        const Hd = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.12, 0.26), headMat, lamps.length);
        const glow = [];
        lamps.forEach((l, i) => {
          const yaw = -Math.atan2(l.dz, l.dx);
          d.rotation.set(0, 0, 0); d.position.set(l.x, 3, l.z); d.updateMatrix(); P.setMatrixAt(i, d.matrix);
          d.rotation.set(0, yaw, 0); d.position.set(l.x + l.dx * 0.7, 5.95, l.z + l.dz * 0.7); d.updateMatrix(); A.setMatrixAt(i, d.matrix);
          d.position.set(l.x + l.dx * 1.4, 5.9, l.z + l.dz * 1.4); d.updateMatrix(); Hd.setMatrixAt(i, d.matrix);
          glow.push(l.x + l.dx * 1.4, 5.7, l.z + l.dz * 1.4);
        });
        P.castShadow = true;
        scene.add(P, A, Hd);
        glowPts(glow, 8);
      }
      if (bollards.length) {
        const B = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.11, 0.9, 8), poleMat, bollards.length);
        const T = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.13, 0.14, 10), bollMat, bollards.length);
        const glow = [];
        bollards.forEach((b, i) => {
          d.rotation.set(0, 0, 0);
          d.position.set(b.x, 0.45, b.z); d.updateMatrix(); B.setMatrixAt(i, d.matrix);
          d.position.set(b.x, 0.97, b.z); d.updateMatrix(); T.setMatrixAt(i, d.matrix);
          glow.push(b.x, 0.95, b.z);
        });
        scene.add(B, T);
        glowPts(glow, 2.6);
      }
      for (let i = cams.length - 1; i >= 0; i--) {
        if (Math.hypot(cams[i].x - 60.4, cams[i].z - 156) < 12) cams.splice(i, 1);
      }
      if (cams.length) {
        const camPoleMat = new THREE.MeshStandardMaterial({ color: 0xb9bec2, roughness: 0.4, metalness: 0.6 });
        const camBodyMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ef, roughness: 0.35, metalness: 0.2 });
        const lensMat = new THREE.MeshStandardMaterial({ color: 0x111417, roughness: 0.2, metalness: 0.6 });
        const P = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.09, 4.5, 8), camPoleMat, cams.length);
        const A = new THREE.InstancedMesh(new THREE.BoxGeometry(0.8, 0.06, 0.06), camPoleMat, cams.length);
        const Bd = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.2, 0.22), camBodyMat, cams.length);
        const Ln = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 0.14, 0.16), lensMat, cams.length);
        cams.forEach((c, i) => {
          const yaw = -Math.atan2(c.dz, c.dx);
          d.rotation.set(0, 0, 0); d.position.set(c.x, 2.25, c.z); d.updateMatrix(); P.setMatrixAt(i, d.matrix);
          d.rotation.set(0, yaw, 0); d.position.set(c.x + c.dx * 0.4, 4.45, c.z + c.dz * 0.4); d.updateMatrix(); A.setMatrixAt(i, d.matrix);
          d.rotation.set(0, yaw, -0.35); d.position.set(c.x + c.dx * 0.85, 4.3, c.z + c.dz * 0.85); d.updateMatrix(); Bd.setMatrixAt(i, d.matrix);
          d.position.set(c.x + c.dx * 1.1, 4.21, c.z + c.dz * 1.1); d.updateMatrix(); Ln.setMatrixAt(i, d.matrix);
        });
        P.castShadow = true;
        scene.add(P, A, Bd, Ln);
      }
      out.fixtureCount = { lamps: lamps.length, bollards: bollards.length, cams: cams.length };
      out.fixtureCount = out.fixtureCount || 0;
    })();

    /* ---------- 统一的植树避让：建筑 / 水面 / 道路 / 停车与车库入口 / 广场 / 小品 ---------- */
    const propExclusions = [];
    function treeBlocked(x, z) {
      const toWorldPts = (rec, th) => {
        const c = Math.cos(th), s2 = Math.sin(th);
        const o = rec.__off || [0, 0];
        return rec.pts.map(q => [(q[0] + o[0]) * c + (q[1] + o[1]) * s2, -(q[0] + o[0]) * s2 + (q[1] + o[1]) * c]);
      };
      const inPoly = (px, pz, pts) => {
        let ins = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const xi = pts[i][0], zi = pts[i][1], xj = pts[j][0], zj = pts[j][1];
          if (((zi > pz) !== (zj > pz)) && (px < (xj - xi) * (pz - zi) / (zj - zi) + xi)) ins = !ins;
        }
        return ins;
      };
      const nearEdge = (px, pz, pts, m) => {
        for (let i = 0; i < pts.length; i++) if (pointSegDist(px, pz, pts[i], pts[(i + 1) % pts.length]) < m) return true;
        return false;
      };
      // 建筑
      const bl = [...HW.BLD.A.map(r => ({ r, th: L.THETA_A })), ...HW.BLD.B.map(r => ({ r, th: 0 }))];
      if (HW.BLD.CONF) bl.push({ r: HW.BLD.CONF, th: L.THETA_A });
      for (const { r, th } of bl) {
        if (!r || !r.pts) continue;
        const pts = toWorldPts(r, th);
        if (inPoly(x, z, pts) || nearEdge(x, z, pts, 2.0)) return true;
      }
      // B3 环带
      const cc = L.pWorld(2480, 3760), rI = 98 * L.S, rO = 178 * L.S;
      const dx = x - cc[0], dz = z - cc[1], d = Math.hypot(dx, dz);
      let ang = Math.atan2(dz, dx) * 180 / Math.PI; if (ang < 0) ang += 360;
      if (d > rI - 1.5 && d < rO + 1.5 && ang > 78 && ang < 297) return true;
      // 水面
      for (const w of (HW.ANN.water || [])) {
        const pts = w.pts.map(q => L.pWorld(q[0], q[1]));
        if (inPoly(x, z, pts) || nearEdge(x, z, pts, 1.0)) return true;
      }
      // 道路（车行 + 人行 + 小桥）
      const roads = [...(HW.ANN.roads || []).map(r => ({ w: r.w || 2, pts: r.pts.map(q => L.pWorld(q[0], q[1])) })),
                     ...L.roads.map(r => ({ w: r.w || 14, pts: r.pts.map(q => L.pWorld(q[0], q[1])) }))];
      for (const r of roads) {
        const m = (r.w > 2.05 ? 3.0 : 1.6);
        if (polyDist(x, z, r.pts) < r.w / 2 + m) return true;
      }
      // 停车 / 车库入口 / 门岗 / 广场
      for (const k of ['parking', 'gate', 'plaza']) {
        for (const f of (HW.ANN[k] || [])) {
          const pts = f.pts.map(q => L.pWorld(q[0], q[1]));
          if (inPoly(x, z, pts) || nearEdge(x, z, pts, k === 'parking' ? 2.5 : (k === 'gate' ? 2.5 : 1.2))) return true;
        }
      }
      // 小品避让
      for (const e of propExclusions) if (Math.hypot(x - e.x, z - e.z) < e.r) return true;
      return false;
    }

    /* ---------- 水中金鱼（观鱼台附近） ---------- */
    (function goldfish() {
      const TER2 = window.HW_TERRAIN || { waterLevel: -1.35 };
      const candidates = [[48, -72], [52, -67], [44, -65], [58, -75], [50, -63], [45, -76]];
      const group = new THREE.Group();
      const colors = [0xff5a00, 0xff9200, 0xffc400, 0xe01b1b, 0xff7a33, 0xffd84d];
      const fishGeo = new THREE.SphereGeometry(0.34, 10, 8);
      const tailGeo = new THREE.ConeGeometry(0.18, 0.35, 8);
      const fishMats = colors.map(c => new THREE.MeshBasicMaterial({ color: c }));
      const outFish = [];
      for (const [cx, cz] of candidates) {
        if (terrainHeight(cx, cz) > TER2.waterLevel - 0.05) continue;
        for (let i = 0; i < 3; i++) {
          const grp = new THREE.Group();
          const body = new THREE.Mesh(fishGeo, fishMats[(i + outFish.length) % fishMats.length]);
          body.scale.set(0.7, 0.5, 1.35); grp.add(body);
          const tail = new THREE.Mesh(tailGeo, body.material);
          tail.rotation.x = Math.PI / 2; tail.scale.set(0.7, 1, 1);
          tail.position.z = -0.42; grp.add(tail);
          grp.position.set(cx, TER2.waterLevel - 0.01, cz);
          group.add(grp);
          outFish.push({ mesh: grp, cx: cx + (Math.random() - 0.5) * 2, cz: cz + (Math.random() - 0.5) * 2,
            rx: 1.5 + Math.random() * 2.5, rz: 1.2 + Math.random() * 2, phase: Math.random() * 6.28,
            speed: 0.25 + Math.random() * 0.25, y: TER2.waterLevel - 0.02 - Math.random() * 0.06 });
        }
      }
      scene.add(group);
      out.fish = outFish;
    })();

    /* ---------- 黑天鹅（A1/A2 之间的水面） ---------- */
    (function blackSwans() {
      const TERW = window.HW_TERRAIN || { waterLevel: -1.35 };
      const cen = { x: 50.6, z: 30.8 };
      const black = new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.65 });
      const white = new THREE.MeshStandardMaterial({ color: 0xf1efe8, roughness: 0.8 });
      const red = new THREE.MeshStandardMaterial({ color: 0xc93a24, roughness: 0.5 });
      function makeSwan() {
        const g = new THREE.Group();
        const body = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), black);
        body.scale.set(0.55, 0.34, 0.95); body.position.y = 0.32; body.castShadow = true; g.add(body);
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 8), black);
        tail.rotation.x = -Math.PI / 2; tail.position.set(0, 0.42, -0.92); g.add(tail);
        const neckPts = [
          new THREE.Vector3(0, 0.34, 0.55),
          new THREE.Vector3(0, 0.78, 0.66),
          new THREE.Vector3(0.03, 1.12, 0.52),
          new THREE.Vector3(0.08, 1.28, 0.32),
        ];
        const neck = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(neckPts), 14, 0.085, 8, false), black);
        neck.castShadow = true; g.add(neck);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), black);
        head.scale.set(1, 0.9, 1.25); head.position.set(0.09, 1.34, 0.3); g.add(head);
        const beak = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.24, 6), red);
        beak.rotation.x = Math.PI / 2; beak.position.set(0.09, 1.31, 0.5); g.add(beak);
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.04), white);
        band.position.set(0.09, 1.35, 0.43); g.add(band);
        // 白色翼尖
        for (const sx of [-1, 1]) {
          const w = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), white);
          w.scale.set(0.55, 0.18, 0.85); w.position.set(sx * 0.42, 0.42, -0.3); g.add(w);
        }
        return g;
      }
      const group = new THREE.Group();
      const list = [];
      const waterY = TERW.waterLevel + 0.03;
      for (let i = 0; i < 2; i++) {
        const sw = makeSwan();
        const s0 = 0.85 + i * 0.12;
        sw.scale.setScalar(s0);
        group.add(sw);
        list.push({
          mesh: sw, cx: cen.x, cz: cen.z,
          rx: 2.6 + i * 1.2, rz: 1.9 + i * 0.9,
          phase: i * Math.PI + 0.4, speed: 0.07 + i * 0.02,
          y: waterY,
        });
      }
      scene.add(group);
      out.swans = list;
    })();

    /* ---------- 场地小品（来自标注备注） ---------- */
    (function props() {
      function toW(rec) { return rec.pts.map(q => L.pWorld(q[0], q[1])); }
      const toWorldPts = (rec, th) => { const c = Math.cos(th), s2 = Math.sin(th); return rec.pts.map(q => [q[0] * c + q[1] * s2, -q[0] * s2 + q[1] * c]); };
      const bPolys = [...HW.BLD.A.map(r => toWorldPts(r, L.THETA_A)), ...HW.BLD.B.map(r => toWorldPts(r, 0))];
      if (HW.BLD.CONF) bPolys.push(toWorldPts(HW.BLD.CONF, L.THETA_A));
      const wPolys = (HW.ANN.water || []).map(w => w.pts.map(q => L.pWorld(q[0], q[1])));
      const inPoly = (x, z, pts) => {
        let ins = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const xi = pts[i][0], zi = pts[i][1], xj = pts[j][0], zj = pts[j][1];
          if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) ins = !ins;
        }
        return ins;
      };
      const nearEdge = (x, z, pts, m) => {
        for (let i = 0; i < pts.length; i++) if (pointSegDist(x, z, pts[i], pts[(i + 1) % pts.length]) < m) return true;
        return false;
      };
      const ok = (x, z, m) => {
        for (const p of bPolys) if (inPoly(x, z, p) || nearEdge(x, z, p, m)) return false;
        for (const p of wPolys) if (inPoly(x, z, p) || nearEdge(x, z, p, 0.8)) return false;
        return true;
      };
      const matWood = new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: 0.85 });
      const matWoodDark = new THREE.MeshStandardMaterial({ color: 0x5f482f, roughness: 0.9 });
      const matStone = new THREE.MeshStandardMaterial({ color: 0x6c6862, roughness: 0.92 });
      const matWhite = M.whiteBright;
      const matDark = new THREE.MeshStandardMaterial({ color: 0x21262b, roughness: 0.4, metalness: 0.5 });
      const matRed = new THREE.MeshStandardMaterial({ color: 0xc43a2c, roughness: 0.5 });
      const matBlue = new THREE.MeshStandardMaterial({ color: 0x2b5fa8, roughness: 0.45, metalness: 0.3 });
      const matGreen = new THREE.MeshStandardMaterial({ color: 0x2e7d5b, roughness: 0.45, metalness: 0.3 });
      const matScreen = new THREE.MeshStandardMaterial({ color: 0x0b1a20, roughness: 0.3, emissive: 0x2b7f96, emissiveIntensity: 0.5 });
      const matLeaf = new THREE.MeshBasicMaterial({ color: 0x2f4a24 });
      const matLeaf2 = new THREE.MeshBasicMaterial({ color: 0x3b5a2b });
      const matFlower = [0xd65a4a, 0xe8b04a, 0xd77ab0, 0xf0e6c8].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));

      function textTex(text, color, bg) {
        const c = document.createElement('canvas'); c.width = 512; c.height = 192;
        const g = c.getContext('2d');
        g.clearRect(0, 0, 512, 192);
        if (bg) { g.fillStyle = bg; g.fillRect(0, 0, 512, 192); }
        g.font = '800 110px "PingFang SC","Microsoft YaHei",sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = color; g.fillText(text, 256, 100);
        const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
      }
      function label(text, x, y, z, w, h, color, bg, yaw) {
        const t = textTex(text, color, bg);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
          new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide }));
        m.position.set(x, y, z); m.rotation.y = yaw || 0; scene.add(m); return m;
      }
      function addTree(x, z, s) {
        if (!treeBlocked(x, z)) treeSpots.push({ x, z, kind: 'broad', s: s || 1.0 });
      }
      function addShrub(x, z, s) {
        if (!treeBlocked(x, z)) treeSpots.push({ x, z, kind: 'shrub', s: s || 0.8 });
      }
      function bigTree(x, z, trunkH, canopyR) {
        // 直接并入原有实例化树木系统，颜色/形态与园区其他乔木完全一致
        const sBig = Math.min(1.35, Math.max(0.9, (canopyR / 3.3) * 1.05));
        treeSpots.push({ x, z, kind: 'broad', s: sBig });
      }
      function roadDir(x, z) {
        const lines = [...(HW.ANN.roads || []).map(r => ({ w: r.w || 2, pts: r.pts.map(p => L.pWorld(p[0], p[1])) })),
                       ...L.roads.map(r => ({ w: r.w || 14, pts: r.pts.map(p => L.pWorld(p[0], p[1])) }))];
        let best = null;
        for (const r of lines) for (let i = 0; i < r.pts.length - 1; i++) {
          const a = r.pts[i], b = r.pts[i + 1];
          const vx = b[0] - a[0], vz = b[1] - a[1];
          const len = Math.hypot(vx, vz) || 1;
          const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / (len * len)));
          const px = a[0] + vx * t, pz = a[1] + vz * t;
          const d = Math.hypot(x - px, z - pz);
          if (!best || d < best.d) best = { d, tx: vx / len, tz: vz / len, w: r.w || 8 };
        }
        return best || { d: 1e9, tx: 1, tz: 0 };
      }
      function gateProp(p) {
        const rd = roadDir(p.x, p.z);
        const cx = -rd.tz, cz = rd.tx; // 垂直道路 = 杆件方向
        const yaw = -Math.atan2(cz, cx);
        const g = new THREE.Group(); g.position.set(p.x, groundAt(p.x, p.z), p.z); g.rotation.y = yaw; scene.add(g);
        // 岗亭
        const bW = 2.3, bD = 2.1, bH = 2.7;
        const base = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.5, 0.25, bD + 0.5), matStone);
        base.position.y = 0.12; base.receiveShadow = true; g.add(base);
        const booth = new THREE.Mesh(new THREE.BoxGeometry(bW, bH, bD), M.storefront);
        booth.position.y = 0.25 + bH / 2; booth.castShadow = true; g.add(booth);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.6, 0.18, bD + 0.6), matWhite);
        roof.position.y = 0.25 + bH + 0.09; roof.castShadow = true; g.add(roof);
        const band = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.04, 0.9, bD + 0.04), M.greenGlass);
        band.position.y = 0.25 + bH * 0.62; g.add(band);
        const door = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 2.05), matScreen);
        door.position.set(0, 1.28, bD / 2 + 0.03); g.add(door);
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.24), matScreen);
        scr.position.set(bW / 2 + 0.03, 1.05, 0); scr.rotation.y = Math.PI / 2; g.add(scr);
        const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.22), matRed);
        beacon.position.set(0, 0.25 + bH + 0.26, 0); g.add(beacon);
        const armLen = Math.max(4.5, (rd.w || 8) * 0.55);
        for (const side of [1, -1]) {
          const arm = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.1, 0.12), matWhite);
          arm.position.set(side * (bW / 2 + armLen / 2), 1.08, 0); g.add(arm);
          const nStripe = Math.max(3, Math.floor(armLen / 0.95));
          for (let k = 0; k < nStripe; k++) {
            const st = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.11, 0.13), matRed);
            st.position.set(side * (bW / 2 + 0.55 + k * 0.95), 1.08, 0); g.add(st);
          }
        }
        const camPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 6), matDark);
        camPole.position.set(bW / 2 - 0.2, 0.25 + bH + 0.5, 0.2); camPole.scale.y = 0.45; g.add(camPole);
        const cam = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.16), matWhite);
        cam.position.set(bW / 2 - 0.2, 0.25 + bH + 0.85, 0.2); g.add(cam);
      }
      function pedGates(p) {
        const lines = [
          ...(HW.ANN.roads || []).map(r => ({ w: r.w || 2, pts: r.pts.map(q => L.pWorld(q[0], q[1])) })),
          ...L.roads.map(r => ({ w: r.w || 14, pts: r.pts.map(q => L.pWorld(q[0], q[1])) })),
        ];
        let best = null;
        for (const r of lines) for (let i = 0; i < r.pts.length - 1; i++) {
          const a2 = r.pts[i], b2 = r.pts[i + 1];
          const vx = b2[0] - a2[0], vz = b2[1] - a2[1];
          const len = Math.hypot(vx, vz) || 1;
          const t = Math.max(0, Math.min(1, ((p.x - a2[0]) * vx + (p.z - a2[1]) * vz) / (len * len)));
          const px = a2[0] + vx * t, pz = a2[1] + vz * t;
          const d = Math.hypot(p.x - px, p.z - pz);
          if (!best || d < best.d) best = { d, x: px, z: pz, tx: vx / len, tz: vz / len, w: r.w || 2 };
        }
        if (!best) return;
        const rowW = Math.max(1.4, Math.min(5.5, best.w - 0.3));
        const n = Math.max(2, Math.min(5, Math.round(rowW / 0.9) + 1));
        const g = new THREE.Group();
        g.position.set(best.x, groundAt(best.x, best.z), best.z);
        const cxDir = -best.tz, czDir = best.tx;
        g.rotation.y = -Math.atan2(czDir, cxDir); // 局部 X 横跨道路
        scene.add(g);
        const spacing = rowW / (n - 1);
        for (let i = 0; i < n; i++) {
          const x = -rowW / 2 + i * spacing;
          const box = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.0, 0.6), matWhite);
          box.position.set(x, 0.5, 0); box.castShadow = true; g.add(box);
          const glass = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.55), M.greenGlass);
          glass.position.set(x, 1.25, 0); g.add(glass);
          const led = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.55), i % 2 ? matGreen : matRed);
          led.position.set(x, 1.5, 0); g.add(led);
        }
      }
      function huaweiLogo(g, cx, cy, r) {
        g.fillStyle = '#cf1f24';
        for (let i = 0; i < 8; i++) {
          const a = i / 8 * Math.PI * 2;
          g.save(); g.translate(cx, cy); g.rotate(a);
          g.beginPath(); g.ellipse(0, -r * 0.55, r * 0.2, r * 0.48, 0, 0, Math.PI * 2); g.fill();
          g.restore();
        }
        g.beginPath(); g.arc(cx, cy, r * 0.18, 0, 7); g.fill();
      }
      function gateSignTex(letter, zh, en, area) {
        const c = document.createElement('canvas'); c.width = 512; c.height = 1024;
        const g = c.getContext('2d');
        g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, 512, 1024);
        g.strokeStyle = '#d9d5cb'; g.lineWidth = 6; g.strokeRect(3, 3, 506, 1018);
        huaweiLogo(g, 88, 92, 52);
        g.fillStyle = '#cf1f24';
        g.font = '700 150px Arial'; g.textAlign = 'left'; g.textBaseline = 'middle';
        g.fillText(letter, 160, 96);
        g.fillStyle = '#1d2328';
        g.font = '600 108px "PingFang SC","Microsoft YaHei",sans-serif';
        g.fillText(zh, 40, 330);
        g.fillStyle = '#6b7178';
        g.font = '500 40px "PingFang SC","Microsoft YaHei",sans-serif';
        g.fillText(area || '', 42, 282);
        g.fillStyle = '#3a4148';
        g.font = '400 38px "Helvetica Neue",Arial,sans-serif';
        g.fillText(en, 42, 410);
        g.strokeStyle = '#cf1f24'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(40, 470); g.lineTo(470, 470); g.stroke();
        g.fillStyle = '#6b7178';
        g.font = '400 34px "PingFang SC","Microsoft YaHei",sans-serif';
        g.fillText('华为武汉基地', 42, 900);
        g.font = '400 30px "Helvetica Neue",Arial,sans-serif';
        g.fillText('HUAWEI WUHAN', 42, 946);
        g.font = '400 30px "PingFang SC","Microsoft YaHei",sans-serif';
        g.fillText('九峰三路', 42, 990);
        const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
      }
      const GATE_TABLE = [
        { x: -155.1, z: -311.1, letter: 'A', zh: '北门', en: 'North Gate', area: 'A区' },
        { x: -191.0, z: -91.7, letter: 'A', zh: '西门', en: 'West Gate', area: 'A区' },
        { x: 158.6, z: -290.0, letter: 'A', zh: '东二门', en: 'East Gate 2', area: 'A区' },
        { x: 223.1, z: -85.4, letter: 'A', zh: '东门', en: 'East Gate', area: 'A区' },
        { x: 85.8, z: 136.8, letter: 'A', zh: '南门', en: 'South Gate', area: 'A区' },
        { x: 78.9, z: 204.3, letter: 'B', zh: '北门', en: 'North Gate', area: 'B区' },
        { x: 235.2, z: 334.8, letter: 'B', zh: '东门', en: 'East Gate', area: 'B区' },
        { x: -53.1, z: 368.6, letter: 'B', zh: '西门', en: 'West Gate', area: 'B区' },
      ];
      function gateNameFor(x, z) {
        let best = null;
        for (const g of GATE_TABLE) {
          const d = Math.hypot(g.x - x, g.z - z);
          if (!best || d < best.d) best = Object.assign({ d }, g);
        }
        return best;
      }
      function addGateSign(x, z, yaw, letter, zh, en, area) {
        const g = new THREE.Group();
        g.position.set(x, groundAt(x, z), z); g.rotation.y = yaw;
        scene.add(g);
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.22, 0.5), matStone);
        base.position.y = 0.11; base.receiveShadow = true; g.add(base);
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.02, 2.55, 0.24), matWhite);
        body.position.y = 1.48; body.castShadow = true; g.add(body);
        const tex = gateSignTex(letter, zh, en, area);
        const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.FrontSide });
        for (const [zz, ry] of [[0.13, 0], [-0.13, Math.PI]]) {
          const face = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 2.4), mat);
          face.position.set(0, 1.48, zz); face.rotation.y = ry; g.add(face);
        }
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.1, 0.34), matWhite);
        cap.position.y = 2.78; g.add(cap);
        propExclusions.push({ x, z, r: 2 });
      }

      function stone(p) {
        const g = new THREE.Group();
        g.position.set(p.x, groundAt(p.x, p.z), p.z);
        // 朝向最近的市政道路
        let extR = null;
        for (const r of L.roads) for (let i = 0; i < r.pts.length - 1; i++) {
          const A = L.pWorld(r.pts[i][0], r.pts[i][1]), B = L.pWorld(r.pts[i + 1][0], r.pts[i + 1][1]);
          const vx = B[0] - A[0], vz = B[1] - A[1];
          const len = Math.hypot(vx, vz) || 1;
          const t = Math.max(0, Math.min(1, ((p.x - A[0]) * vx + (p.z - A[1]) * vz) / (len * len)));
          const px = A[0] + vx * t, pz = A[1] + vz * t;
          const d = Math.hypot(p.x - px, p.z - pz);
          if (!extR || d < extR.d) extR = { d, x: px, z: pz };
        }
        g.rotation.y = extR ? Math.atan2(extR.x - p.x, extR.z - p.z) : 0;
        scene.add(g);
        const sandMat = new THREE.MeshStandardMaterial({ color: 0xb9843f, roughness: 0.92, flatShading: true });
        const base = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.35, 3.2), matStone);
        base.position.y = 0.17; base.receiveShadow = true; g.add(base);
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), sandMat);
        rock.scale.set(3.6, 2.15, 1.55); rock.position.set(0, 2.1, 0); rock.rotation.y = 0;
        rock.castShadow = true; rock.receiveShadow = true; g.add(rock);
        // 红色书法“华为”
        const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
        const cg = c.getContext('2d');
        cg.clearRect(0, 0, 1024, 512);
        cg.font = '700 370px "STKaiti","KaiTi","Kaiti SC","PingFang SC",serif';
        cg.textAlign = 'center'; cg.textBaseline = 'middle';
        cg.fillStyle = 'rgba(60,20,10,.25)';
        cg.fillText('华为', 516, 268);
        cg.fillStyle = '#c8231f';
        cg.fillText('华为', 512, 260);
        const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
        const faceMat = new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide });
        if (window.HUAWEI_SIGN_DATA) {
          new THREE.TextureLoader().load(window.HUAWEI_SIGN_DATA, (im) => {
            im.encoding = THREE.sRGBEncoding; im.anisotropy = 8;
            faceMat.map = im; faceMat.needsUpdate = true;
          });
        }
        const face = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.67), faceMat);
        face.position.set(0, 2.15, 1.56);
        g.add(face);
        // 南门门牌（参考图的白色标识牌）
        propExclusions.push({ x: p.x, z: p.z, r: 10 });
      }
      function roundabout(p) {
        const r = p.r || 8;
        const gy = groundAt(p.x, p.z);
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.4, r + 0.4, 0.28, 40), matStone);
        ring.position.set(p.x, gy + 0.14, p.z); ring.receiveShadow = true; scene.add(ring);
        const soil = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.45, 40), M.soil);
        soil.position.set(p.x, gy + 0.225, p.z); scene.add(soil);
        for (let i = 0; i < 28; i++) {
          const a = i / 28 * Math.PI * 2;
          const rr = r * 0.55 + rand() * r * 0.3;
          const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32 + rand() * 0.16, 0), matFlower[i % 4]);
          f.position.set(p.x + Math.cos(a) * rr, gy + 0.52, p.z + Math.sin(a) * rr); scene.add(f);
        }
        bigTree(p.x, p.z, 7.5, 3.4);
      }
      function planter(p) {
        const r = p.r || 3;
        const gy = groundAt(p.x, p.z);
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.45, 32), matStone);
        ring.position.set(p.x, gy + 0.225, p.z); ring.receiveShadow = true; scene.add(ring);
        const soil = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.3, r - 0.3, 0.5, 32), M.soil);
        soil.position.set(p.x, gy + 0.3, p.z); scene.add(soil);
        if (p.tree) bigTree(p.x, p.z, 6, 2.6);
        if (p.shrubs) for (let i = 0; i < 9; i++) {
          const a = i / 9 * Math.PI * 2, rr = r * 0.5;
          addShrub(p.x + Math.cos(a) * rr, p.z + Math.sin(a) * rr, 0.7 + rand() * 0.3);
        }
      }
      function parkingRow(p) {
        const n = p.n || 6, sw = 2.9, depth = 5.2;
        const rowLen = n * sw;
        const g = new THREE.Group(); g.position.set(p.x, groundAt(p.x, p.z), p.z);
        {
          // 出口朝最近的园区车行道：局部 -X 为出口，行车道方向为停排长边
          const roadsA = (HW.ANN.roads || []).filter(r => (r.w || 0) > 2.05).map(r => r.pts.map(q => L.pWorld(q[0], q[1])));
          let near = null;
          for (const pts of roadsA) for (let i = 0; i < pts.length - 1; i++) {
            const A = pts[i], B = pts[i + 1];
            const vx = B[0] - A[0], vz = B[1] - A[1];
            const len2 = vx * vx + vz * vz || 1;
            const t = Math.max(0, Math.min(1, ((p.x - A[0]) * vx + (p.z - A[1]) * vz) / len2));
            const px = A[0] + vx * t, pz = A[1] + vz * t;
            const d = Math.hypot(p.x - px, p.z - pz);
            if (!near || d < near.d) near = { d, x: px, z: pz };
          }
          if (near) {
            let dx = near.x - p.x, dz = near.z - p.z;
            const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
            g.rotation.y = Math.atan2(dz, -dx);
          } else if (p.axis === 'x') g.rotation.y = -Math.PI / 2;
        }
        scene.add(g);
        const lot = new THREE.Mesh(new THREE.BoxGeometry(depth + 1.8, 0.06, rowLen + 1.4), M.asphalt);
        lot.position.set(0.3, 0.03, 0); lot.receiveShadow = true; g.add(lot);
        for (let i = 0; i <= n; i++) {
          const line = new THREE.Mesh(new THREE.BoxGeometry(depth, 0.02, 0.1), M.lane);
          line.position.set(0.3, 0.07, -rowLen / 2 + i * sw); g.add(line);
        }
        for (let i = 0; i < n; i++) {
          const z = -rowLen / 2 + (i + 0.5) * sw;
          // 车尾充电桩（车位东端），桩面朝西
          const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.55, 0.5), matWhite);
          body.position.set(depth / 2 + 0.55, 0.78, z); body.castShadow = true; g.add(body);
          const face = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.9), matBlue);
          face.position.set(depth / 2 + 0.34, 0.85, z); face.rotation.y = -Math.PI / 2; g.add(face);
          const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.14), matScreen);
          scr.position.set(depth / 2 + 0.335, 1.2, z); scr.rotation.y = -Math.PI / 2; g.add(scr);
          const top = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.11, 0.52), p.brand === 'harmony' ? matRed : matGreen);
          top.position.set(depth / 2 + 0.55, 1.6, z); g.add(top);
          if (p.brand === 'harmony') {
            const t = label('鸿蒙智行', 0, 0, 0, 0.9, 0.18, '#fff', 'rgba(196,58,44,.95)', -Math.PI / 2);
            if (t.parent) t.parent.remove(t);
            t.position.set(depth / 2 + 0.29, 1.6, z);
            g.add(t);
          }
          // 车挡
          const stop = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, sw * 0.55), matWhite);
          stop.position.set(-depth / 2 + 0.55, 0.1, z); g.add(stop);
        }
        propExclusions.push({ x: p.x, z: p.z, r: Math.max(depth, rowLen) / 2 + 1.5 });
      }
      function benchCanopy(p) {
        const g = new THREE.Group(); g.position.set(p.x, groundAt(p.x, p.z), p.z); g.rotation.y = 0.5; scene.add(g);
        const benchWood = new THREE.MeshStandardMaterial({ color: 0xc08334, roughness: 0.62, envMapIntensity: 0.25 });
        const benchMetal = new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.5, metalness: 0.45 });
        const bench = makeParkBench(2.0, benchWood, benchMetal);
        bench.position.set(0, 0, 0.1);
        g.add(bench);
        for (const [sx, sz] of [[-1.9, -1.1], [1.9, -1.1], [-1.9, 1.1], [1.9, 1.1]]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.5, 0.09), matWoodDark);
          post.position.set(sx, 1.25, sz); g.add(post);
        }
        const roof = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 2.6), matWhite);
        roof.position.y = 2.55; roof.castShadow = true; g.add(roof);
      }
      function cameraWarning(p) {
        const g = new THREE.Group(); g.position.set(p.x, groundAt(p.x, p.z), p.z); scene.add(g);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 3.6, 8), matDark);
        pole.position.y = 1.8; pole.castShadow = true; g.add(pole);
        const cam = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.2), matWhite);
        cam.position.set(0.25, 3.4, 0); cam.rotation.z = -0.35; g.add(cam);
        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.12), matDark);
        lens.position.set(0.44, 3.3, 0); g.add(lens);
        const speaker = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.16), matDark);
        speaker.position.set(-0.2, 2.6, 0); g.add(speaker);
        // 不写文字提示：仅靠靠近时触发语音/浮层提醒
        out.warningCamera = { x: p.x, z: p.z };
      }
      function platform(p) {
        // 找离备注点最近的广场边；外法向取"从广场边指向备注点"的方向
        let best = null;
        for (const f of (HW.ANN.plaza || [])) {
          const pts = f.pts.map(q => L.pWorld(q[0], q[1]));
          for (let i = 0; i < pts.length; i++) {
            const a2 = pts[i], b2 = pts[(i + 1) % pts.length];
            const len = Math.hypot(b2[0] - a2[0], b2[1] - a2[1]);
            if (len < 4) continue;
            const mx = (a2[0] + b2[0]) / 2, mz = (a2[1] + b2[1]) / 2;
            const d = Math.hypot(mx - p.x, mz - p.z);
            if (!best || d < best.d) best = { d, len, mx, mz, a: a2, b: b2 };
          }
        }
        if (!best) return;
        const platLen = Math.min(40, best.len);          // 与广场边等长
        const N = 5, RISE = 0.15, RUN = 0.40;            // 5 级台阶
        const D = 6.0;                                    // 平台进深
        const plazaTop = 0.04;
        const deckTop = plazaTop - N * RISE;              // 比广场低 0.75m
        const waterY = (window.HW_TERRAIN ? window.HW_TERRAIN.waterLevel : -1.35);

        // 外法向：由广场边指向备注点
        const ex = (best.b[0] - best.a[0]) / best.len, ez = (best.b[1] - best.a[1]) / best.len;
        let nx = -ez, nz = ex;
        if (nx * (p.x - best.mx) + nz * (p.z - best.mz) < 0) { nx = -nx; nz = -nz; }
        const yaw = Math.atan2(nx, nz);                   // 局部 +Z = 外法向

        const g = new THREE.Group();
        g.position.set(best.mx, 0, best.mz);
        g.rotation.y = yaw;
        scene.add(g);

        // 台阶：第 1 级上沿紧贴广场边（z=0），逐级向外下降
        for (let i = 0; i < N; i++) {
          const top = plazaTop - RISE * (i + 1);
          const st = new THREE.Mesh(new THREE.BoxGeometry(platLen, 0.5, RUN), matStone);
          st.position.set(0, top - 0.25, i * RUN + RUN / 2);
          st.receiveShadow = true; st.castShadow = true; g.add(st);
        }
        // 平台：内边紧贴最后一级台阶下沿（z = N*RUN）
        const zIn = N * RUN;
        const deckMat = new THREE.MeshStandardMaterial({ color: 0x6b4f33, roughness: 0.9 });
        const deck = new THREE.Mesh(new THREE.BoxGeometry(platLen, 0.35, D), deckMat);
        deck.position.set(0, deckTop - 0.175, zIn + D / 2);
        deck.castShadow = true; deck.receiveShadow = true; g.add(deck);

        // 支撑桩
        for (const [x, zz] of [[-platLen / 2 + 0.5, zIn + 0.5], [platLen / 2 - 0.5, zIn + 0.5], [platLen / 2 - 0.5, zIn + D - 0.5], [-platLen / 2 + 0.5, zIn + D - 0.5]]) {
          const h = deckTop - waterY;
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, h, 0.22), matWoodDark);
          post.position.set(x, waterY + h / 2, zz); g.add(post);
        }
        // 栏杆：外沿 + 两端（台阶一侧开放）
        const railY = deckTop + 0.95;
        for (const xx of [-platLen / 2, platLen / 2]) {
          const rl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, D), matWoodDark);
          rl.position.set(xx, railY, zIn + D / 2); g.add(rl);
        }
        const rlOut = new THREE.Mesh(new THREE.BoxGeometry(platLen, 0.08, 0.08), matWoodDark);
        rlOut.position.set(0, railY, zIn + D); g.add(rlOut);
        for (const [x, zz] of [[-platLen / 2, zIn + D], [platLen / 2, zIn + D], [-platLen / 2, zIn], [platLen / 2, zIn]]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.0, 0.09), matWoodDark);
          post.position.set(x, deckTop + 0.5, zz); g.add(post);
        }
        // 沙滩伞 + 躺椅
        const nU = Math.max(2, Math.min(4, Math.round(platLen / 7)));
        for (let i = 0; i < nU; i++) {
          const ux = -platLen / 2 + (i + 0.5) * (platLen / nU), uz = zIn + D * (i % 2 ? 0.66 : 0.36);
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6), matWhite);
          pole.position.set(ux, deckTop + 1.3, uz); g.add(pole);
          const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.55, 10), i % 2 ? matRed : matFlower[1]);
          canopy.position.set(ux, deckTop + 2.45, uz); g.add(canopy);
          // 座椅背朝广场，人面向水面（+Z 为水面方向）
          const chair = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 0.55), matWood);
          chair.position.set(ux, deckTop + 0.38, uz); g.add(chair);
          const back = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 0.08), matWood);
          back.position.set(ux, deckTop + 0.6, uz - 1.0); g.add(back);
        }
        propExclusions.push({ x: best.mx + nx * (zIn + D / 2), z: best.mz + nz * (zIn + D / 2), r: Math.max(platLen, D) / 2 + 2 });
      }
      function gym(p) {
        // A5 一层东南角：沿两条临街立面做连续大玻璃健身区
        const rec = HW.BLD.A.find(r => r.id === '1229223179') || HW.BLD.A[0];
        const th = L.THETA_A, c = Math.cos(th), s2 = Math.sin(th);
        const Wp = rec.pts.map(q => [q[0] * c + q[1] * s2, -q[0] * s2 + q[1] * c]);
        const cen = Wp.reduce((a2, q) => [a2[0] + q[0] / Wp.length, a2[1] + q[1] / Wp.length], [0, 0]);
        let si = 0;
        Wp.forEach((q, i) => { if (q[0] + q[1] > Wp[si][0] + Wp[si][1]) si = i; });
        const se = Wp[si];
        const n = Wp.length;
        const cand = [
          { other: Wp[(si + 1) % n], len: 0 },
          { other: Wp[(si - 1 + n) % n], len: 0 },
        ];
        cand.forEach(e => e.len = Math.hypot(e.other[0] - se[0], e.other[1] - se[1]));
        cand.sort((x, y) => y.len - x.len);
        const lens = [36, 22];
        cand.forEach((e, idx) => {
          let dx = e.other[0] - se[0], dz = e.other[1] - se[1];
          const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
          const len = Math.min(lens[idx] || 20, l - 1);
          let nx = -dz, nz = dx;
          if (nx * (cen[0] - se[0]) + nz * (cen[1] - se[1]) < 0) { nx = -nx; nz = -nz; }
          const g = new THREE.Group();
          g.position.set(se[0], 0, se[1]);
          g.rotation.y = -Math.atan2(dz, dx);
          scene.add(g);
          const H = 4.1, depth = 1.5;
          const glassMat = new THREE.MeshStandardMaterial({ color: 0x9ec8c0, transparent: true, opacity: 0.3, roughness: 0.08, metalness: 0.25, side: THREE.DoubleSide });
          const glass = new THREE.Mesh(new THREE.PlaneGeometry(len, H), glassMat);
          glass.position.set(len / 2, H / 2, 0.02); g.add(glass);
          for (let x = 0; x <= len; x += 3) {
            const mull = new THREE.Mesh(new THREE.BoxGeometry(0.07, H, 0.07), matWhite);
            mull.position.set(x, H / 2, 0.03); g.add(mull);
          }
          const railTop = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.12), matWhite);
          railTop.position.set(len / 2, H - 0.06, 0.03); g.add(railTop);
          const railBot = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.12), matWhite);
          railBot.position.set(len / 2, 0.12, 0.03); g.add(railBot);
          const back = new THREE.Mesh(new THREE.PlaneGeometry(len, H), new THREE.MeshStandardMaterial({ color: 0x141c20, roughness: 0.95 }));
          back.position.set(len / 2, H / 2, depth); back.rotation.y = Math.PI; g.add(back);
          const floor = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, depth), new THREE.MeshStandardMaterial({ color: 0x2a2f33, roughness: 0.9 }));
          floor.position.set(len / 2, 0.04, depth / 2); g.add(floor);
          const ceil = new THREE.Mesh(new THREE.BoxGeometry(len, 0.1, depth), new THREE.MeshStandardMaterial({ color: 0x1d2429, roughness: 0.9 }));
          ceil.position.set(len / 2, H - 0.05, depth / 2); g.add(ceil);
          if (idx === 0) {
            for (let x = 2.2; x < len - 1.5; x += 3.0) {
              const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 0.72), matDark);
              base.position.set(x, 0.32, 0.85); g.add(base);
              const belt = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.05, 0.55), new THREE.MeshStandardMaterial({ color: 0x0c0f11, roughness: 1 }));
              belt.position.set(x, 0.41, 0.85); g.add(belt);
              const up = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.15, 0.1), matDark);
              up.position.set(x, 0.95, 0.55); g.add(up);
              const con = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.3, 0.08), matScreen);
              con.position.set(x, 1.5, 0.55); g.add(con);
            }
          } else {
            const rack = new THREE.Mesh(new THREE.BoxGeometry(Math.min(4.5, len - 2), 1.0, 0.42), matDark);
            rack.position.set(len / 2, 0.5, depth - 0.35); g.add(rack);
            for (let x = len / 2 - 1.6; x <= len / 2 + 1.6; x += 0.8) {
              const db = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.3), matDark);
              db.position.set(x, 1.05, depth - 0.35); g.add(db);
            }
            const bench = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, 0.5), matDark);
            bench.position.set(len * 0.3, 0.5, 0.85); g.add(bench);
          }
          const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6),
            new THREE.MeshBasicMaterial({ map: textTex('健身房', '#fff', 'rgba(196,58,44,.92)'), transparent: true, side: THREE.DoubleSide }));
          sign.position.set(Math.min(len / 2, 9), H + 0.3, 0.05); g.add(sign);
          propExclusions.push({ x: se[0] + dx * len / 2, z: se[1] + dz * len / 2, r: len / 2 + 2 });
        });
      }
      function windmill(p) {
        // 避开道路/步道与水面
        const roadLines = [
          ...L.paths.map(r => r.pts.map(q => L.pWorld(q[0], q[1]))),
          ...L.roads.map(r => r.pts.map(q => L.pWorld(q[0], q[1]))),
          ...(HW.ANN.roads || []).map(r => r.pts.map(q => L.pWorld(q[0], q[1]))),
        ];
        const roadD = (x, z) => {
          let d = 1e9;
          for (const pts of roadLines) for (let i = 0; i < pts.length - 1; i++) {
            const A = pts[i], B = pts[i + 1];
            const vx = B[0] - A[0], vz = B[1] - A[1];
            const l2 = vx * vx + vz * vz || 1;
            const t = Math.max(0, Math.min(1, ((x - A[0]) * vx + (z - A[1]) * vz) / l2));
            d = Math.min(d, Math.hypot(x - (A[0] + vx * t), z - (A[1] + vz * t)));
          }
          return d;
        };
        const inW = (x, z) => waterWorldPolys.some(P => terrInPoly(x, z, P));
        const cands = [[0, 0], [0, -7], [0, 7], [-7, 0], [7, 0], [-8, -7], [8, -7], [-10, 4], [10, 4]];
        let wx = p.x, wz = p.z;
        for (const [ox, oz] of cands) {
          const x = p.x + ox, z = p.z + oz;
          if (!inW(x, z) && roadD(x, z) > 6) { wx = x; wz = z; break; }
        }
        let wt = null, wd = 1e9;
        for (const P of waterWorldPolys) for (const q of P) {
          const d = Math.hypot(q[0] - wx, q[1] - wz);
          if (d < wd) { wd = d; wt = q; }
        }
        const yaw = wt ? Math.atan2(wt[0] - wx, wt[1] - wz) : 0.6;
        const g = new THREE.Group(); g.position.set(wx, groundAt(wx, wz), wz); g.rotation.y = yaw; scene.add(g);
        const mwRed = new THREE.MeshStandardMaterial({ color: 0xa8322a, roughness: 0.72, envMapIntensity: 0.2 });
        const mwRedDark = new THREE.MeshStandardMaterial({ color: 0x7c241e, roughness: 0.75, envMapIntensity: 0.2 });
        const mwYellow = new THREE.MeshStandardMaterial({ color: 0xe8b93a, roughness: 0.6, envMapIntensity: 0.25 });
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 4.2, 8), mwRed);
        tower.position.y = 2.1; tower.castShadow = true; g.add(tower);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.0, 8), mwRedDark);
        cap.position.y = 4.7; g.add(cap);
        const hub = new THREE.Group(); hub.position.set(0, 3.9, 1.2); hub.rotation.x = -0.14; g.add(hub);
        for (let i = 0; i < 4; i++) {
          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.6, 0.08), mwYellow);
          blade.position.y = 1.3; blade.rotation.z = i * Math.PI / 2;
          const holder = new THREE.Group(); holder.add(blade); holder.rotation.z = i * Math.PI / 2;
          blade.position.set(0, 1.3, 0); blade.rotation.z = 0;
          // 用 holder 旋转实现四叶
          holder.rotation.z = i * Math.PI / 2;
          blade.position.set(0, 1.3, 0.02);
          hub.add(holder);
        }
        out.windmill = hub;
      }
      function trees(p) {
        for (let i = 0; i < (p.n || 3); i++) {
          const a = rand() * Math.PI * 2, r = rand() * 5;
          addTree(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, 0.9 + rand() * 0.5);
        }
        if (p.shrubs) for (let i = 0; i < (p.n || 3) + 2; i++) {
          const a = rand() * Math.PI * 2, r = rand() * 6;
          addShrub(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, 0.6 + rand() * 0.3);
        }
      }

      const PR = { roundabout: 2, planter: 1.5, gate: 4, pedGates: 4, stone: 5, chargers: 3, parkingChargers: 10, benchCanopy: 4, cameraWarning: 2.5, platform: 12, gym: 7, windmill: 4 };
      for (const p of (window.HW_PROPS || [])) {
        if (p.type === 'roundabout') propExclusions.push({ x: p.x, z: p.z, r: (p.r || 8) + 2 });
        else if (p.type === 'planter') propExclusions.push({ x: p.x, z: p.z, r: (p.r || 3) + 1.5 });
        else if (PR[p.type]) propExclusions.push({ x: p.x, z: p.z, r: PR[p.type] });
        if (p.type === 'roundabout') roundabout(p);
        else if (p.type === 'planter') planter(p);
        else if (p.type === 'gate') gateProp(p);
        else if (p.type === 'pedGates') pedGates(p);
        else if (p.type === 'stone') stone(p);
        else if (p.type === 'chargers') parkingRow(p);
        else if (p.type === 'parkingChargers') parkingRow(p);
        else if (p.type === 'benchCanopy') benchCanopy(p);
        else if (p.type === 'cameraWarning') cameraWarning(p);
        else if (p.type === 'platform') platform(p);
        else if (p.type === 'gym') gym(p);
        else if (p.type === 'windmill') windmill(p);
        else if (p.type === 'trees') trees(p);
      }
    })();

    // 风车东侧水边：乌龟与石头（乌龟在水体中部安全游动，不穿模）
    (function turtlesAndStones() {
      const wm = (window.HW_PROPS || []).find(pp => pp.type === 'windmill');
      if (!wm) return;
      const WL = (window.HW_TERRAIN && HW_TERRAIN.waterLevel) || -1.35;
      const isWater = (x, z) => waterWorldPolys.some(P => terrInPoly(x, z, P));
      const segDist = (x, z, a, b) => {
        const vx = b[0] - a[0], vz = b[1] - a[1];
        const l2 = vx * vx + vz * vz || 1;
        const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / l2));
        return Math.hypot(x - (a[0] + vx * t), z - (a[1] + vz * t));
      };
      const polyC = (P) => P.reduce((a, q) => [a[0] + q[0] / P.length, a[1] + q[1] / P.length], [0, 0]);
      let pond = null, pd = 1e9;
      for (const P of waterWorldPolys) {
        const c = polyC(P);
        const d = Math.hypot(c[0] - (wm.x + 8), c[1] - wm.z);
        if (d < pd) { pd = d; pond = P; }
      }
      if (!pond) return;
      const C = polyC(pond);
      let minEdge = 1e9;
      for (let i = 0; i < pond.length; i++) minEdge = Math.min(minEdge, segDist(C[0], C[1], pond[i], pond[(i + 1) % pond.length]));
      // 岸石：靠风车一侧的岸线
      const bpts = [];
      for (let i = 0; i < pond.length; i++) {
        const a = pond[i], b = pond[(i + 1) % pond.length];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const n = Math.max(1, Math.ceil(l / 1.5));
        for (let k = 0; k < n; k++) bpts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
      }
      bpts.sort((p, q) => Math.hypot(p[0] - wm.x, p[1] - wm.z) - Math.hypot(q[0] - wm.x, q[1] - wm.z));
      const shellMat = new THREE.MeshStandardMaterial({ color: 0x16240f, roughness: 0.95, envMapIntensity: 0.02 });
      const skinMat = new THREE.MeshStandardMaterial({ color: 0x2e3a22, roughness: 0.95, envMapIntensity: 0.02 });
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x33312c, roughness: 1, envMapIntensity: 0.02 });
      const stonePos = [];
      for (let i = 0; i < bpts.length && stonePos.length < 6; i++) {
        const p2 = bpts[i];
        if (stonePos.some(q => Math.hypot(p2[0] - q[0], p2[1] - q[1]) < 3.0)) continue;
        const sc = 0.5 + (i % 3) * 0.25;
        const dx = C[0] - p2[0], dz = C[1] - p2[1];
        const dl = Math.hypot(dx, dz) || 1;
        const x = p2[0] + dx / dl * 0.9, z = p2[1] + dz / dl * 0.9;
        const r = new THREE.Mesh(new THREE.IcosahedronGeometry(sc, 1), rockMat);
        r.scale.set(1.3, 0.55, 1.0);
        r.position.set(x, WL + sc * 0.22, z);
        r.rotation.y = i * 1.3;
        r.castShadow = true; r.receiveShadow = true;
        scene.add(r);
        stonePos.push([x, z, sc * 1.3 + 0.7]);
      }
      // 水龟：放在水体中部，绕小圈缓慢游动
      const turtles = [];
      const baseR = Math.min(3.2, Math.max(1.4, minEdge * 0.35));
      for (let i = 0; i < 4; i++) {
        const a = i / 4 * Math.PI * 2 + 0.5;
        const bx = C[0] + Math.cos(a) * baseR;
        const bz = C[1] + Math.sin(a) * baseR;
        const safe = (rr) => {
          for (let k = 0; k < 20; k++) {
            const aa = k / 20 * Math.PI * 2;
            const x = bx + Math.cos(aa) * (rr + 0.6), z = bz + Math.sin(aa) * (rr + 0.6);
            if (!isWater(x, z)) return false;
            for (const [sx, sz, sr] of stonePos) if (Math.hypot(x - sx, z - sz) < sr) return false;
          }
          return true;
        };
        let rr = 0;
        for (const cand of [1.2, 0.9, 0.6, 0.3, 0]) { if (safe(cand)) { rr = cand; break; } }
        const y = WL + 0.02;
        const g = new THREE.Group();
        g.position.set(bx, y, bz);
        g.scale.setScalar(1.25);
        g.rotation.y = i * 1.7;
        const shell = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), shellMat);
        shell.scale.set(1.15, 0.42, 0.85);
        shell.castShadow = true;
        g.add(shell);
        const top = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), shellMat);
        top.scale.set(1.0, 0.35, 0.75);
        top.position.y = 0.12;
        g.add(top);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), skinMat);
        head.position.set(0.58, 0.08, 0);
        g.add(head);
        for (const [lx, lz] of [[0.3, 0.3], [0.3, -0.3], [-0.32, 0.3], [-0.32, -0.3]]) {
          const leg = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), skinMat);
          leg.scale.set(1.3, 0.7, 1);
          leg.position.set(lx, 0.02, lz);
          g.add(leg);
        }
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.25, 6), skinMat);
        tail.position.set(-0.58, 0.04, 0);
        tail.rotation.z = Math.PI / 2;
        g.add(tail);
        scene.add(g);
        turtles.push({ mesh: g, cx: bx, cz: bz, y, land: false, r: rr, speed: 0.3 + i * 0.05, phase: i * 1.7 });
      }
      out.turtles = turtles;
    })();

    /* ---------- 车辆（沿道路停放与按车道行驶） ---------- */
    /* ---------- 车辆（沿道路停放与按车道行驶） ---------- */
    (function cars() {
      function boxGeo(w, h, d, x, y, z, rx, rz) {
        const g = new THREE.BoxGeometry(w, h, d);
        if (rx) g.rotateX(rx);
        if (rz) g.rotateZ(rz);
        g.translate(x, y, z);
        return g;
      }
      const bodyGeo = mergeGeos([
        boxGeo(1.8, 0.5, 4.2, 0, 0.55, 0),
        boxGeo(1.68, 0.22, 1.1, 0, 0.86, 1.4),
        boxGeo(1.68, 0.22, 0.85, 0, 0.86, -1.62),
        boxGeo(1.46, 0.07, 1.62, 0, 1.37, -0.05),
        boxGeo(0.18, 0.08, 0.12, 0.95, 1.02, 0.72),
        boxGeo(0.18, 0.08, 0.12, -0.95, 1.02, 0.72),
      ]);
      const glassGeo = mergeGeos([
        boxGeo(1.52, 0.42, 1.72, 0, 1.11, -0.05),
        boxGeo(1.4, 0.04, 0.68, 0, 1.12, 0.92, -0.55),
        boxGeo(1.4, 0.04, 0.66, 0, 1.12, -1.02, 0.55),
      ]);
      const wheelGeo = mergeGeos([
        new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14).rotateZ(Math.PI / 2).translate(0.82, 0.32, 1.35),
        new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14).rotateZ(Math.PI / 2).translate(-0.82, 0.32, 1.35),
        new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14).rotateZ(Math.PI / 2).translate(0.82, 0.32, -1.35),
        new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14).rotateZ(Math.PI / 2).translate(-0.82, 0.32, -1.35),
      ]);
      const headGeo = mergeGeos([
        boxGeo(0.34, 0.14, 0.05, 0.56, 0.7, 2.12),
        boxGeo(0.34, 0.14, 0.05, -0.56, 0.7, 2.12),
      ]);
      const tailGeo = mergeGeos([
        boxGeo(0.34, 0.12, 0.05, 0.56, 0.72, -2.12),
        boxGeo(0.34, 0.12, 0.05, -0.56, 0.72, -2.12),
      ]);
      const colors = [0xdadde0, 0x2f3338, 0xb7bdc2, 0x7d2f28, 0x33506b, 0xe8e6e0, 0x4d5b4a, 0x1d2024];
      const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.55 });
      const glassMatCar = new THREE.MeshStandardMaterial({ color: 0x141b21, roughness: 0.12, metalness: 0.7 });
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x15181b, roughness: 0.9 });
      const headMat = new THREE.MeshStandardMaterial({ color: 0xfff4dc, emissive: 0xffe6b8, emissiveIntensity: 0.9, roughness: 0.3 });
      const tailMat = new THREE.MeshStandardMaterial({ color: 0xa11f1f, emissive: 0x8e1515, emissiveIntensity: 0.7, roughness: 0.4 });

      const toW = (p) => L.pWorld(p[0], p[1]);
      const toWorldPts = (rec, th) => { const c = Math.cos(th), s2 = Math.sin(th); return rec.pts.map(p => [p[0] * c + p[1] * s2, -p[0] * s2 + p[1] * c]); };
      const bPolys = [...HW.BLD.A.map(r => toWorldPts(r, L.THETA_A)), ...HW.BLD.B.map(r => toWorldPts(r, 0))];
      if (HW.BLD.CONF) bPolys.push(toWorldPts(HW.BLD.CONF, L.THETA_A));
      const wPolys = (HW.ANN.water || []).map(w => w.pts.map(toW));
      const gPolys = [...(HW.ANN.gate || []), ...(HW.ANN.parking || [])].map(f => f.pts.map(toW));
      const propGates = (window.HW_PROPS || []).filter(p => p.type === 'gate' || p.type === 'pedGates' || p.type === 'roundabout');
      const inPoly = (x, z, pts) => {
        let ins = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const xi = pts[i][0], zi = pts[i][1], xj = pts[j][0], zj = pts[j][1];
          if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) ins = !ins;
        }
        return ins;
      };
      const nearPoly = (x, z, pts, m) => {
        if (inPoly(x, z, pts)) return true;
        for (let i = 0; i < pts.length; i++) if (pointSegDist(x, z, pts[i], pts[(i + 1) % pts.length]) < m) return true;
        return false;
      };
      const roadsW = (HW.ANN.roads || []).filter(r => !r.bridge && (r.w || 0) > 2.05).map(r => ({ w: r.w, pts: r.pts.map(toW) }));
      const cityW = L.roads.map(r => ({ w: r.w, pts: r.pts.map(toW) }));
      function free(x, z) {
        for (const p of bPolys) if (nearPoly(x, z, p, 2.2)) return false;
        for (const p of wPolys) if (nearPoly(x, z, p, 1.5)) return false;
        for (const p of gPolys) if (nearPoly(x, z, p, 14)) return false;
        for (const p of propGates) {
          const rr = p.type === 'roundabout' ? (p.r || 8) + 6 : 16;
          if (Math.hypot(x - p.x, z - p.z) < rr) return false;
        }
        return true;
      }
      const parked = [];
      for (const r of roadsW) {
        for (const side of [1, -1]) {
          const off = offsetPolyline(r.pts, side * Math.max(0.8, r.w / 2 - 1.25));
          for (let i = 0; i < off.length - 1; i++) {
            const a = off[i], b = off[i + 1];
            const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
            const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
            let t = 3 + rand() * 4;
            while (t < len - 2.5 && parked.length < 260) {
              const x = a[0] + (b[0] - a[0]) * t / len, z = a[1] + (b[1] - a[1]) * t / len;
              if (rand() < 0.5 && free(x, z)) {
                parked.push({ x, z, ang: ang + (rand() < 0.5 ? 0 : Math.PI) });
                t += 5.6 + rand() * 1.0;
              } else t += 6.2;
            }
          }
        }
      }
      const routes = cityW.map(r => {
        let total = 0;
        for (let i = 0; i < r.pts.length - 1; i++) total += Math.hypot(r.pts[i + 1][0] - r.pts[i][0], r.pts[i + 1][1] - r.pts[i][1]);
        return Object.assign(r, { total });
      }).filter(r => r.total > 60).sort((p, q) => q.total - p.total).slice(0, 10);
      const movers = [];
      for (const r of routes) {
        const n = Math.max(2, Math.round(r.total / 80));
        for (let i = 0; i < n && movers.length < 48; i++) {
          const rev = i % 2 === 1;
          movers.push({
            pts: rev ? r.pts.slice().reverse() : r.pts,
            t: rand(), speed: (9 + rand() * 5) / r.total, lane: r.w * 0.24,
          });
        }
      }
      const N = Math.max(1, parked.length + movers.length);
      const parts = {
        body: new THREE.InstancedMesh(bodyGeo, mat, N),
        glass: new THREE.InstancedMesh(glassGeo, glassMatCar, N),
        wheels: new THREE.InstancedMesh(wheelGeo, wheelMat, N),
        head: new THREE.InstancedMesh(headGeo, headMat, N),
        tail: new THREE.InstancedMesh(tailGeo, tailMat, N),
      };
      const d = new THREE.Object3D();
      const place = (i, x, z, ang, color) => {
        d.position.set(x, 0, z);
        d.rotation.set(0, Math.PI / 2 - ang, 0);
        d.updateMatrix();
        for (const k in parts) parts[k].setMatrixAt(i, d.matrix);
        if (color) parts.body.setColorAt(i, color);
      };
      parked.forEach((p, i) => place(i, p.x, p.z, p.ang, new THREE.Color(colors[Math.floor(rand() * colors.length)])));
      movers.forEach((m, i) => {
        m.idx = parked.length + i;
        parts.body.setColorAt(m.idx, new THREE.Color(colors[i % colors.length]));
      });
      for (const k in parts) {
        parts[k].castShadow = true;
        parts[k].receiveShadow = true;
        parts[k].frustumCulled = false;
        scene.add(parts[k]);
      }
      out.cars = { parts: Object.values(parts), body: parts.body, movers, dummy: new THREE.Object3D() };
    })();

    /* ---------- 树木 ---------- */
    (function trees() {
      const spots = out.treeSpots;
      // 路边行道树
      for (const r of L.roads) {
        if (r.kind === 'tram') continue;
        const pts = r.pts.map(p => L.pWorld(p[0], p[1]));
        for (const side of [1, -1]) {
          const off = offsetPolyline(pts, side * (r.w / 2 + 7.5));
          let t = 0;
          for (let i = 0; i < off.length - 1; i++) {
            const a = off[i], b = off[i + 1];
            const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
            t = 6 + rand() * 6;
            while (t < len) {
              const x = a[0] + (b[0] - a[0]) * t / len + (rand() - 0.5) * 2;
              const z = a[1] + (b[1] - a[1]) * t / len + (rand() - 0.5) * 2;
              if (!treeBlocked(x, z)) spots.push({ x, z, kind: rand() < 0.85 ? 'broad' : 'conifer', s: 0.9 + rand() * 0.45 });
              t += 10 + rand() * 5;
            }
          }
        }
      }
      // 园区绿化随机种植
      const obstacles = [];
      for (const b of buildings) {
        const theta = b.grp.userData.theta || 0;
      }
      // 简化障碍：用几何体包围盒
      const boxes = [];
      aGroup.updateMatrixWorld(true);
      bGroup.updateMatrixWorld(true);
      scene.updateMatrixWorld(true);
      aGroup.traverse(o => { if (o.isMesh && o.userData.building) boxes.push(new THREE.Box3().setFromObject(o)); });
      bGroup.traverse(o => { if (o.isMesh && o.userData.building) boxes.push(new THREE.Box3().setFromObject(o)); });
      const pondSpecs = [...L.A.ponds.map(p => ({ p, th: L.THETA_A })), ...L.B.ponds.map(p => ({ p, th: 0 }))];
      function blocked(x, z) { return treeBlocked(x, z); }
      for (let zi = 0; zi < L.treeZones.length; zi++) {
        const zone = L.treeZones[zi];
        const area = (zone[2] - zone[0]) * (zone[3] - zone[1]);
        const dens = zi < 2 ? 380 : 300;
        const n = Math.min(380, Math.floor(area / dens));
        for (let i = 0; i < n; i++) {
          const x = zone[0] + rand() * (zone[2] - zone[0]);
          const z = zone[1] + rand() * (zone[3] - zone[1]);
          if (blocked(x, z)) continue;
          const kind = rand() < 0.22 ? 'conifer' : (rand() < 0.16 ? 'shrub' : 'broad');
          spots.push({ x, z, kind, s: 0.85 + rand() * 0.55 });
        }
      }
      // 球场/场地周围
      // 建筑庭院/缝隙补种乔木
      const sites = [
        ...HW.BLD.A.map(r => ({ r, th: L.THETA_A })),
        ...HW.BLD.B.map(r => ({ r, th: 0 })),
      ];
      for (const { r, th } of sites) {
        const c = r.pts.reduce((a, p) => [a[0] + p[0] / r.pts.length, a[1] + p[1] / r.pts.length], [0, 0]);
        const cw = [c[0] * Math.cos(th) + c[1] * Math.sin(th), -c[0] * Math.sin(th) + c[1] * Math.cos(th)];
        const xs = r.pts.map(p => p[0]), ys = r.pts.map(p => p[1]);
        const rad = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * 0.24;
        for (let k = 0; k < 30; k++) {
          const ang = rand() * Math.PI * 2, rr = Math.sqrt(rand()) * rad;
          const x = cw[0] + Math.cos(ang) * rr, z = cw[1] + Math.sin(ang) * rr;
          if (blocked(x, z)) continue;
          spots.push({ x, z, kind: rand() < 0.18 ? 'conifer' : 'broad', s: 0.75 + rand() * 0.5 });
          if (rand() < 0.35) spots.push({ x: x + 1.4, z: z - 1.2, kind: 'shrub', s: 0.55 + rand() * 0.3 });
        }
      }
      // 绿地边缘的低矮花境：沿步道外缘点状布置，避开道路、水体、建筑及场地标注
      {
        const pathsW = L.paths.map(p => p.pts.map(q => L.pWorld(q[0], q[1])));
        const flowerBeds = [];
        let bedSeed = 20261217;
        const bedRand = () => {
          bedSeed = (Math.imul(bedSeed, 1664525) + 1013904223) >>> 0;
          return bedSeed / 4294967296;
        };
        for (const zone of L.treeZones) {
          for (let i = 0; i < 95 && flowerBeds.length < 54; i++) {
            const x = zone[0] + bedRand() * (zone[2] - zone[0]);
            const z = zone[1] + bedRand() * (zone[3] - zone[1]);
            if (treeBlocked(x, z)) continue;
            let pathD = 1e9;
            for (const pts of pathsW) pathD = Math.min(pathD, polyDist(x, z, pts));
            if (pathD < 4.5 || pathD > 26) continue;
            if (flowerBeds.some(p => Math.hypot(p.x - x, p.z - z) < 9)) continue;
            flowerBeds.push({ x, z, s: 0.75 + bedRand() * 0.55, phase: bedRand() * Math.PI * 2 });
          }
        }
        const bedGeo = new THREE.SphereGeometry(1, 10, 7);
        bedGeo.scale(1.65, 0.13, 1.05);
        const bedMats = [0x68784a, 0x788454, 0x5c7148].map(color => new THREE.MeshStandardMaterial({ color, roughness: 1 }));
        // 分色实例分别建组，低矮轮廓只丰富绿地，不遮挡步道视线
        for (let variant = 0; variant < bedMats.length; variant++) {
          const batch = flowerBeds.filter((_, i) => i % bedMats.length === variant);
          if (!batch.length) continue;
          const mesh = new THREE.InstancedMesh(bedGeo, bedMats[variant], batch.length);
          const dummy = new THREE.Object3D();
          batch.forEach((p, i) => {
            dummy.position.set(p.x, groundAt(p.x, p.z) + 0.08, p.z);
            dummy.rotation.y = p.phase;
            dummy.scale.setScalar(p.s);
            dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
          });
          mesh.receiveShadow = true;
          scene.add(mesh);
        }
        out.flowerBedCount = flowerBeds.length;
      }

      // 最终检查：任何树点都不能落在道路范围内
      {
        const rds = [
          ...(HW.ANN.roads || []).map(r => ({ w: r.w || 2, pts: r.pts.map(q => L.pWorld(q[0], q[1])) })),
          ...L.roads.map(r => ({ w: r.w || 14, pts: r.pts.map(q => L.pWorld(q[0], q[1])) })),
        ];
        for (let i = spots.length - 1; i >= 0; i--) {
          const sp = spots[i];
          for (const r of rds) {
            if (polyDist(sp.x, sp.z, r.pts) < r.w / 2 + (r.w > 2.05 ? 2.6 : 1.4)) { spots.splice(i, 1); break; }
          }
        }
      }
      // 华为石周围清空树木
      {
        const sx = 60.4, sz = 156.0;
        for (let i = spots.length - 1; i >= 0; i--) {
          if (Math.hypot(spots[i].x - sx, spots[i].z - sz) < 12) spots.splice(i, 1);
        }
      }
      // —— 合并实例
      const broad = spots.filter(s => s.kind === 'broad');
      const conif = spots.filter(s => s.kind === 'conifer');
      const shrubs = spots.filter(s => s.kind === 'shrub');

      // 树冠：多球合并
      function canopyGeo() {
        const parts = [];
        const mk = (r, x, y, z, sy) => {
          const g = new THREE.IcosahedronGeometry(r, 1);
          g.scale(1, sy || 0.9, 1);
          g.translate(x, y, z);
          parts.push(g);
        };
        mk(2.55, 0, 6.9, 0, 0.96);
        mk(1.95, 1.85, 6.1, 0.65, 0.9);
        mk(1.9, -1.75, 6.3, -0.75, 0.9);
        mk(1.5, 0.35, 8.55, -1.2, 0.86);
        mk(1.35, -0.9, 8.0, 1.05, 0.86);
        mk(1.25, 2.1, 7.35, -0.5, 0.86);
        mk(1.1, -2.25, 7.05, 0.2, 0.86);
        return mergeGeos(parts);
      }
      const broadGeo = canopyGeo();
      const broadMat = new THREE.MeshStandardMaterial({ color: 0x22361b, roughness: 1, envMapIntensity: 0.08 });
      const trunkGeo = new THREE.CylinderGeometry(0.24, 0.38, 5.4, 7);
      const bMesh = new THREE.InstancedMesh(broadGeo, broadMat, Math.max(1, broad.length));
      const tMesh = new THREE.InstancedMesh(trunkGeo, M.trunk, Math.max(1, broad.length));
      const d = new THREE.Object3D();
      const greens = [0x3d5a2b, 0x476734, 0x33502a, 0x53723c, 0x2f4a26];
      broad.forEach((s, i) => {
        const gy = groundAt(s.x, s.z);
        d.position.set(s.x, gy, s.z);
        d.rotation.y = rand() * Math.PI * 2;
        d.scale.setScalar(s.s * 1.15);
        d.updateMatrix();
        bMesh.setMatrixAt(i, d.matrix);
        bMesh.setColorAt(i, new THREE.Color(greens[i % greens.length]).offsetHSL(0, 0, (rand() - 0.5) * 0.04));
        d.position.set(s.x, gy + 2.7 * s.s, s.z);
        d.rotation.y = rand();
        d.scale.setScalar(s.s);
        d.updateMatrix();
        tMesh.setMatrixAt(i, d.matrix);
      });
      bMesh.castShadow = true; bMesh.receiveShadow = true;
      tMesh.castShadow = true;
      scene.add(bMesh, tMesh);

      // 针叶树
      function coniferGeo() {
        const parts = [];
        const cone = (r, h, y) => { const g = new THREE.ConeGeometry(r, h, 7); g.translate(0, y, 0); parts.push(g); };
        cone(2.4, 5.0, 5.4); cone(1.85, 4.2, 7.8); cone(1.2, 3.4, 10.0);
        return mergeGeos(parts);
      }
      const cGeo = coniferGeo();
      const cMatCon = new THREE.MeshStandardMaterial({ color: 0x1b2c17, roughness: 1, envMapIntensity: 0.06 });
      const cMesh = new THREE.InstancedMesh(cGeo, cMatCon, Math.max(1, conif.length));
      const cTrunk = new THREE.InstancedMesh(trunkGeo, M.trunk, Math.max(1, conif.length));
      conif.forEach((s, i) => {
        const gy2 = groundAt(s.x, s.z);
        d.position.set(s.x, gy2, s.z);
        d.rotation.y = rand() * Math.PI * 2;
        d.scale.setScalar(s.s * 1.1);
        d.updateMatrix();
        cMesh.setMatrixAt(i, d.matrix);
        cMesh.setColorAt(i, new THREE.Color(0x385230).offsetHSL(0, 0, (rand() - 0.5) * 0.05));
        d.position.set(s.x, gy2 + 2.7 * s.s, s.z); d.updateMatrix();
        cTrunk.setMatrixAt(i, d.matrix);
      });
      cMesh.castShadow = true; cMesh.receiveShadow = true;
      cTrunk.castShadow = true;
      scene.add(cMesh, cTrunk);

      // 灌木
      const sGeo = new THREE.IcosahedronGeometry(1.5, 1);
      sGeo.scale(1.3, 0.75, 1.3);
      sGeo.translate(0, 0.9, 0);
      const sMat = new THREE.MeshStandardMaterial({ color: 0x263a20, roughness: 1, envMapIntensity: 0.06 });
      const sMesh = new THREE.InstancedMesh(sGeo, sMat, Math.max(1, shrubs.length));
      shrubs.forEach((s, i) => {
        d.position.set(s.x, groundAt(s.x, s.z), s.z); d.rotation.y = rand() * 6.28; d.scale.setScalar(s.s); d.updateMatrix();
        sMesh.setMatrixAt(i, d.matrix);
        sMesh.setColorAt(i, new THREE.Color(0x4a6a36).offsetHSL(0, 0, (rand() - 0.5) * 0.05));
      });
      sMesh.castShadow = true;
      scene.add(sMesh);

      out.treeCount = spots.length;
    })();

    /* ---------- 街道家具：树池 / 长椅 / 垃圾箱 / 行人 ---------- */
    (function streetFurniture() {
      const pathsW = L.paths.map(p => ({ w: p.w || 5, pts: p.pts.map(q => L.pWorld(q[0], q[1])) }));
      const roadsAll = [
        ...L.roads.map(r => ({ w: r.w || 14, pts: r.pts.map(q => L.pWorld(q[0], q[1])) })),
        ...(HW.ANN.roads || []).map(r => ({ w: r.w || 2, pts: r.pts.map(q => L.pWorld(q[0], q[1])) })),
      ];
      const nearRoad = (x, z, m) => roadsAll.some(r => polyDist(x, z, r.pts) < r.w / 2 + m);
      // 不允许落在水域 / 桥下水体上
      const waterPolys = (HW.ANN.water || []).map(w => w.pts.map(q => L.pWorld(q[0], q[1])));
      const inWater = (x, z, m) => waterPolys.some(p => pointInPts(x, z, p) || polyDist(x, z, p) < m);
      const bed = (TER.waterLevel || -1.35) - 0.2;
      const onLand = (x, z) => terrainHeight(x, z) > bed;

      // 树池：靠步道的阔叶树加一圈土环
      const broad = (out.treeSpots || []).filter(s => s.kind === 'broad');
      const nearPath = (x, z, m) => pathsW.some(p => polyDist(x, z, p.pts) < p.w / 2 + m);
      const pitTrees = broad.filter(s => nearPath(s.x, s.z, 7));
      if (pitTrees.length) {
        const ringGeo = new THREE.RingGeometry(1.3, 1.9, 14);
        ringGeo.rotateX(-Math.PI / 2);
        const ringMat = new THREE.MeshStandardMaterial({ color: 0x5a4934, roughness: 1 });
        const rings = new THREE.InstancedMesh(ringGeo, ringMat, pitTrees.length);
        const d0 = new THREE.Object3D();
        pitTrees.forEach((s, i) => {
          d0.position.set(s.x, groundAt(s.x, s.z) + 0.02, s.z);
          d0.scale.setScalar(Math.max(0.7, Math.min(1.3, s.s || 1)));
          d0.updateMatrix();
          rings.setMatrixAt(i, d0.matrix);
        });
        rings.receiveShadow = true;
        scene.add(rings);
      }

      const woodMat = new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: 0.85 });
      const binMat = new THREE.MeshStandardMaterial({ color: 0x3d4a3d, roughness: 0.75 });
      const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9b48f, roughness: 0.8 });
      const legMat = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.9 });
      const cloth = [0x7a3b3b, 0x3b5a7a, 0x4a4a4a, 0x6a6a3a, 0x2f5a4a]
        .map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));

      let nBench = 0, nBin = 0, nPerson = 0;
      for (const p of pathsW) {
        for (let i = 0; i < p.pts.length - 1; i++) {
          const a = p.pts[i], b = p.pts[i + 1];
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (len < 6) continue;
          const tx = (b[0] - a[0]) / len, tz = (b[1] - a[1]) / len;
          const nx = -tz, nz = tx;
          let k = 0;
          for (let t = 14; t < len - 4; t += 36) {
            k++;
            const side = k % 2 ? 1 : -1;
            const bx = a[0] + tx * t + nx * side * (p.w / 2 + 1.6);
            const bz = a[1] + tz * t + nz * side * (p.w / 2 + 1.6);
            if (nearRoad(bx, bz, 1.5) || inWater(bx, bz, 1.2) || !onLand(bx, bz)) continue;
            const gy = groundAt(bx, bz);
            const yaw = Math.atan2(-nx * side, -nz * side);
            if (nBench < 28) {
              const benchWood = new THREE.MeshStandardMaterial({ color: 0xc08334, roughness: 0.62, envMapIntensity: 0.25 });
              const benchMetal = new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.5, metalness: 0.45 });
              const g = makeParkBench(1.8, benchWood, benchMetal);
              g.position.set(bx, gy, bz);
              g.rotation.y = yaw;
              scene.add(g);
              nBench++;
            }
            if (nBin < 14 && k % 3 === 0) {
              const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.85, 10), binMat);
              bin.position.set(bx + nx * side * 0.95, gy + 0.45, bz + nz * side * 0.95);
              bin.castShadow = true;
              scene.add(bin);
              nBin++;
            }
            if (nPerson < 18 && rand() < 0.45) {
              const px = a[0] + tx * t - nx * side * 1.1;
              const pz = a[1] + tz * t - nz * side * 1.1;
              if (!nearRoad(px, pz, 0.8) && !inWater(px, pz, 0.8) && onLand(px, pz)) {
                const gy2 = groundAt(px, pz);
                const g = new THREE.Group();
                const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.0, 8), cloth[nPerson % cloth.length]);
                body.position.y = 0.85; g.add(body);
                const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), skinMat);
                head.position.y = 1.5; g.add(head);
                const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.62, 6), legMat);
                legs.position.y = 0.31; g.add(legs);
                g.position.set(px, gy2, pz);
                g.rotation.y = rand() * Math.PI * 2;
                g.traverse(o => { if (o.isMesh) o.castShadow = true; });
                scene.add(g);
                nPerson++;
              }
            }
          }
        }
      }
      out.streetFurniture = { benches: nBench, bins: nBin, people: nPerson, pits: pitTrees.length };
    })();

    out.materials = M;
    out.terrainHeight = terrainHeight;
    out.groundAt = groundAt;
    return out;
  };

  // 虚线
  function addDashes(scene, pts, off, dashLen, gapLen, mat) {
    const geo = new THREE.PlaneGeometry(dashLen, 0.2);
    const count = 400;
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    const d = new THREE.Object3D();
    let idx = 0, acc = 0;
    for (let i = 0; i < pts.length - 1 && idx < count; i++) {
      const a = pts[i], b = pts[i + 1];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      let t = 0;
      while (t < len && idx < count) {
        const x = a[0] + (b[0] - a[0]) * t / len;
        const z = a[1] + (b[1] - a[1]) * t / len;
        d.position.set(x, 0.03, z);
        d.rotation.set(-Math.PI / 2, 0, -ang + Math.PI / 2);
        d.updateMatrix();
        mesh.setMatrixAt(idx++, d.matrix);
        t += dashLen + gapLen;
      }
    }
    mesh.count = idx;
    scene.add(mesh);
  }
})();
