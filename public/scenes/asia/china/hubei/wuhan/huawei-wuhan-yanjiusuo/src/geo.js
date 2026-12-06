/* ============================================================
   geo.js —— 几何工具 + 标注数据预处理
   所有坐标统一为“世界米”：x 向东，z 向南，y 向上。
   标注像素 → 世界：(px - OX) * S, (py - OY) * S
   ============================================================ */
(function () {
  const HW = (window.HW = window.HW || {});
  const L = HW.layout;
  const S = L.S, OX = L.OX, OY = L.OY;
  const TH = L.THETA_A;             // A 区整体旋转（弧度）
  const AXIS_X = 0;                  // 园区中轴线（南北向）

  const pw = (p) => [(p[0] - OX) * S, (p[1] - OY) * S];
  const pwPts = (pts) => pts.map(pw);

  function rot(p, th, off) {
    const c = Math.cos(th), s = Math.sin(th);
    const x = p[0] + (off ? off[0] : 0), z = p[1] + (off ? off[1] : 0);
    return [x * c + z * s, -x * s + z * c];
  }
  function rotPts(pts, th, off) { return pts.map((p) => rot(p, th, off)); }

  function bbox(pts) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const p of pts) {
      if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
      if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1];
    }
    return [x0, z0, x1, z1];
  }
  function polyArea(pts) {
    let a = 0;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      a += pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1];
    }
    return a / 2;
  }
  function centroid(pts) {
    const a = polyArea(pts);
    if (Math.abs(a) < 1e-6) {
      let x = 0, z = 0;
      for (const p of pts) { x += p[0]; z += p[1]; }
      return [x / pts.length, z / pts.length];
    }
    let cx = 0, cz = 0;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const f = pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1];
      cx += (pts[j][0] + pts[i][0]) * f;
      cz += (pts[j][1] + pts[i][1]) * f;
    }
    return [cx / (6 * a), cz / (6 * a)];
  }
  function pointIn(x, z, pts) {
    let ins = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i][0], zi = pts[i][1], xj = pts[j][0], zj = pts[j][1];
      if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) ins = !ins;
    }
    return ins;
  }
  function segPoint(x, z, a, b) {
    const vx = b[0] - a[0], vz = b[1] - a[1];
    const l2 = vx * vx + vz * vz || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / l2));
    const px = a[0] + vx * t, pz = a[1] + vz * t;
    return { d: Math.hypot(x - px, z - pz), t, x: px, z: pz };
  }
  function polyDist(x, z, pts) {
    let d = 1e9;
    for (let i = 0; i < pts.length; i++) d = Math.min(d, segPoint(x, z, pts[i], pts[(i + 1) % pts.length]).d);
    return d;
  }
  function lineDist(x, z, pts) {
    let d = 1e9;
    for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, segPoint(x, z, pts[i], pts[i + 1]).d);
    return d;
  }
  function nearestOnLine(x, z, pts) {
    let best = { d: 1e9, x: 0, z: 0, t: 0, seg: 0, len: 0 };
    let acc = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const r = segPoint(x, z, a, b);
      if (r.d < best.d) {
        best.d = r.d; best.x = r.x; best.z = r.z;
        best.t = acc + r.t * Math.hypot(b[0] - a[0], b[1] - a[1]);
        best.seg = i;
      }
      acc += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    best.len = acc;
    return best;
  }
  function lineLength(pts) {
    let s = 0;
    for (let i = 0; i < pts.length - 1; i++) s += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    return s;
  }
  function alongPoint(pts, dist) {
    let acc = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (acc + l >= dist) {
        const t = l ? (dist - acc) / l : 0;
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      }
      acc += l;
    }
    return pts[pts.length - 1].slice();
  }
  function resample(pts, step) {
    const out = [pts[0].slice()];
    let acc = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let t = step - acc;
      while (t <= l) {
        out.push([a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l]);
        t += step;
      }
      acc = l - (t - step);
    }
    const last = pts[pts.length - 1];
    const o = out[out.length - 1];
    if (Math.hypot(last[0] - o[0], last[1] - o[1]) > step * 0.25) out.push(last.slice());
    return out;
  }

  /* ---------- 折线 → 带宽度带状面 ---------- */
  function ribbonGeom(pts, width, y, opts) {
    opts = opts || {};
    const half = width / 2;
    const n = pts.length;
    const Ls = [], Rs = [], vs = [];
    let acc = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let dx = b[0] - a[0], dz = b[1] - a[1];
      const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
      // 段法向（左）
      let nx = -dz, nz = dx;
      // 转角 miter 修正
      if (i > 0 && i < n - 1) {
        const p = pts[i - 1], c = pts[i], q = pts[i + 1];
        const d1x = c[0] - p[0], d1z = c[1] - p[1];
        const d2x = q[0] - c[0], d2z = q[1] - c[1];
        const l1 = Math.hypot(d1x, d1z) || 1, l2 = Math.hypot(d2x, d2z) || 1;
        const n1x = -d1z / l1, n1z = d1x / l1;
        const n2x = -d2z / l2, n2z = d2x / l2;
        let mx = n1x + n2x, mz = n1z + n2z;
        const ml = Math.hypot(mx, mz);
        if (ml > 1e-4) {
          mx /= ml; mz /= ml;
          const c2 = Math.max(0.35, mx * n1x + mz * n1z);
          const k = Math.min(2.6, 1 / c2);
          nx = mx * k; nz = mz * k;
        }
      }
      Ls.push([pts[i][0] + nx * half, y, pts[i][1] + nz * half]);
      Rs.push([pts[i][0] - nx * half, y, pts[i][1] - nz * half]);
      if (i > 0) acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      vs.push(acc);
    }
    const pos = [], uv = [], idx = [];
    for (let i = 0; i < n; i++) {
      pos.push(Ls[i][0], Ls[i][1], Ls[i][2]);
      pos.push(Rs[i][0], Rs[i][1], Rs[i][2]);
      const u = vs[i] / (opts.uv || 12);
      uv.push(0, u, 1, u);
    }
    for (let i = 0; i < n - 1; i++) {
      const a = i * 2, b = i * 2 + 1, c = i * 2 + 2, d = i * 2 + 3;
      idx.push(a, b, c, b, d, c);
    }
    // 端头封口
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  /* ---------- 平面多边形（带三角化） ---------- */
  function flatPolyGeom(pts, y) {
    const contour = pts.map((p) => new THREE.Vector2(p[0], -p[1]));
    let tris;
    try { tris = THREE.ShapeUtils.triangulateShape(contour, []); }
    catch (e) { tris = []; }
    const pos = [], uv = [];
    for (const p of pts) { pos.push(p[0], y, p[1]); uv.push(p[0], p[1]); }
    const idx = [];
    for (const t of tris) idx.push(t[0], t[1], t[2]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  HW.geo = {
    S, OX, OY, TH, AXIS_X,
    pw, pwPts, rot, rotPts, bbox, polyArea, centroid, pointIn,
    segPoint, polyDist, lineDist, nearestOnLine, lineLength, alongPoint, resample,
    ribbonGeom, flatPolyGeom,
  };
})();
