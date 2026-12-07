




/* 建筑避让圆 */
const AVOID = [
  [0, 0, 30], [-150, 8, 18], [-116, 0, 16], [-132, 34, 8], [-80, -30, 7], [-80, 30, 7], [-128, -22, 8],
  [52, -10, 11], [92, 20, 6], [104, 46, 7], [66, 36, 9], [30, 52, 10], [150, -12, 8],
  [178, 26, 12], [252, -42, 18], [306, -6, 12], [338, -62, 12], [282, -26, 7],
  [256, 96, 22], [196, 120, 14], [150, 128, 20], [118, 172, 15], [-120, 118, 10],
  [96, 150, 10], [450, 62, 16], [430, 92, 12], [620, -20, 16], [60, 92, 8],
];

function clearOf(x, z, extra = 0) {
  for (const [ax, az, r] of AVOID) {
    if (Math.hypot(x - ax, z - az) < r + extra) return false;
  }
  // 主楼广场
  if (x > -110 && x < -12 && z > -32 && z < 32) return false;
  return true;
}

/* ================================================================== *
 *  树木
 * ================================================================== */
function buildTrees() {
  const group = new THREE.Group();
  const rnd = mulberry32(2024);

  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.34, 3.4, 6);
  trunkGeo.translate(0, 1.7, 0);
  const leafGeo = new THREE.IcosahedronGeometry(1, 1);
  const trunkMat = new THREE.MeshToonMaterial({ color: 0x6d4d35 });
  const leafMat = new THREE.MeshToonMaterial({ color: 0xffffff });

  const N = 1500;
  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, N);
  const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, N * 2);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const col = new THREE.Color();
  let n = 0, ln = 0, guard = 0;
  while (n < N && guard++ < 30000) {
    const x = -230 + rnd() * 1000;
    const z = -175 + rnd() * 380;
    if (!clearOf(x, z, 2)) continue;
    if (distanceToPaths(x, z) < 5.2) continue;
    const h = heightAt(x, z);
    if (h < 8) continue;
    // 山坡更密，平地稀
    if (h < 22 && rnd() < 0.55) continue;
    const sc = 0.75 + rnd() * 0.85;
    p.set(x, h - 0.2, z);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * Math.PI * 2);
    s.set(sc, sc * (0.85 + rnd() * 0.4), sc);
    m.compose(p, q, s);
    trunkMesh.setMatrixAt(n, m);
    trunkMesh.setColorAt(n, col.setHex(0x6d4d35).offsetHSL(0, 0, (rnd() - 0.5) * 0.12));

    // 树冠两层
    const base = 3.0 * sc;
    for (let k = 0; k < 2; k++) {
      const cs = sc * (2.5 - k * 0.55);
      p.set(x + (rnd() - 0.5) * 0.9, h + base * (1.0 + k * 0.62), z + (rnd() - 0.5) * 0.9);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * Math.PI * 2);
      s.set(cs, cs * (0.78 + rnd() * 0.25), cs);
      m.compose(p, q, s);
      leafMesh.setMatrixAt(ln, m);
      const g = 0.42 + rnd() * 0.26;
      col.setRGB(0.16 + rnd() * 0.10, g, 0.16 + rnd() * 0.10);
      leafMesh.setColorAt(ln, col);
      ln++;
    }
    n++;
  }
  trunkMesh.count = n;
  leafMesh.count = ln;
  trunkMesh.castShadow = true; leafMesh.castShadow = true;
  trunkMesh.receiveShadow = true; leafMesh.receiveShadow = true;
  group.add(trunkMesh, leafMesh);

  // 花树（梅园 / 紫薇苑 / 杜鹃园）
  const petalGeo = new THREE.IcosahedronGeometry(1, 1);
  const flowerMat = new THREE.MeshToonMaterial({ color: 0xffffff });
  const FN = 170;
  const flowers = new THREE.InstancedMesh(petalGeo, flowerMat, FN * 2);
  const spots = [[360, -120, 45, 0xf4a6bd], [330, 72, 40, 0xe98fb2], [210, -95, 34, 0xd96b7a], [120, 120, 26, 0xf2b3c6]];
  let fn = 0;
  for (const [cx, cz, rad, color] of spots) {
    for (let i = 0; i < 44; i++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * rad;
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      if (!clearOf(x, z, 1) || distanceToPaths(x, z) < 3) continue;
      const h = heightAt(x, z);
      const sc = 0.7 + rnd() * 0.5;
      for (let k = 0; k < 2; k++) {
        p.set(x, h + 2.2 + k * 1.5, z);
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6.28);
        s.set(sc * (2.0 - k * 0.4), sc * (1.5 - k * 0.3), sc * (2.0 - k * 0.4));
        m.compose(p, q, s);
        flowers.setMatrixAt(fn, m);
        col.setHex(color).offsetHSL(0, 0, (rnd() - 0.5) * 0.12);
        flowers.setColorAt(fn, col);
        fn++;
      }
    }
  }
  flowers.count = fn;
  flowers.castShadow = true;
  group.add(flowers);

  return group;
}

/* ================================================================== *
 *  游人
 * ================================================================== */
function buildPeople() {
  const group = new THREE.Group();
  const rnd = mulberry32(88);
  const bodyGeo = new THREE.CylinderGeometry(0.26, 0.34, 1.15, 7);
  bodyGeo.translate(0, 0.58, 0);
  const headGeo = new THREE.SphereGeometry(0.2, 8, 6);
  headGeo.translate(0, 1.5, 0);
  const bodyMat = new THREE.MeshToonMaterial({ color: 0xffffff });
  const headMat = new THREE.MeshToonMaterial({ color: 0xe8c9a8 });
  const N = 90;
  const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, N);
  const heads = new THREE.InstancedMesh(headGeo, headMat, N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  const col = new THREE.Color();
  const palette = [0xc0392b, 0x2e6f8e, 0xd9a441, 0x5b7f4a, 0x8e5a8a, 0xe0e0d8, 0x3f5b8a, 0xb5651d];
  let n = 0;
  const pathPts = [];
  for (const def of PATH_DEFS) for (const [x, z] of def) pathPts.push([x, z]);
  while (n < N) {
    const [px, pz] = pathPts[Math.floor(rnd() * pathPts.length)];
    const x = px + (rnd() - 0.5) * 7, z = pz + (rnd() - 0.5) * 7;
    const h = heightAt(x, z);
    if (h < 6) continue;
    p.set(x, h, z);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6.28);
    const sc = 0.9 + rnd() * 0.25;
    s.set(sc, sc, sc);
    m.compose(p, q, s);
    bodies.setMatrixAt(n, m);
    heads.setMatrixAt(n, m);
    col.setHex(palette[Math.floor(rnd() * palette.length)]);
    bodies.setColorAt(n, col);
    n++;
  }
  bodies.count = N; heads.count = N;
  bodies.castShadow = true;
  group.add(bodies, heads);
  return group;
}

/* ================================================================== *
 *  仙鹤
 * ================================================================== */
function makeCrane() {
  const g = new THREE.Group();
  const white = new THREE.MeshToonMaterial({ color: 0xf7f3e8 });
  const black = new THREE.MeshToonMaterial({ color: 0x2a2a2a });
  const red = new THREE.MeshToonMaterial({ color: 0xd23a2a });
  const gold = new THREE.MeshToonMaterial({ color: 0xd8a441 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), white);
  body.scale.set(2.1, 0.72, 0.8);
  g.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.15, 1.9, 6), white);
  neck.position.set(0.95, 0.55, 0);
  neck.rotation.z = -0.75;
  g.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 6), white);
  head.position.set(1.62, 1.14, 0);
  g.add(head);
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), red);
  crown.position.set(1.66, 1.3, 0);
  g.add(crown);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.42, 5), gold);
  beak.position.set(1.9, 1.12, 0);
  beak.rotation.z = -Math.PI / 2;
  g.add(beak);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.0, 6), black);
  tail.position.set(-1.2, 0.05, 0);
  tail.rotation.z = Math.PI / 2;
  g.add(tail);
  // 双翼
  const wings = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.25, s * 0.35);
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(-1.1, s * 0.1);
    shape.lineTo(0.35, s * 2.5);
    shape.lineTo(0.55, s * 0.2);
    shape.closePath();
    const w = new THREE.Mesh(new THREE.ShapeGeometry(shape), white);
    w.rotation.x = -Math.PI / 2;
    w.position.z = 0;
    pivot.add(w);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.05, 1.2), black);
    tip.position.set(0.1, 0, s * 1.9);
    pivot.add(tip);
    g.add(pivot);
    wings.push({ pivot, s });
  }
  g.userData.wings = wings;
  g.scale.setScalar(1.5);
  return g;
}

function buildCranes() {
  const group = new THREE.Group();
  const list = [];
  for (let i = 0; i < 3; i++) {
    const c = makeCrane();
    group.add(c);
    list.push({ obj: c, phase: i * 2.1, radius: 52 + i * 16, height: 92 + i * 8, speed: 0.12 + i * 0.02 });
  }
  group.userData.list = list;
  return group;
}

/* ================================================================== *
 *  花瓣
 * ================================================================== */
function buildPetals() {
  const N = 320;
  const pos = new Float32Array(N * 3);
  const rnd = mulberry32(55);
  const seeds = [];
  for (let i = 0; i < N; i++) {
    const a = rnd() * Math.PI * 2, r = rnd() * 90;
    const x = Math.cos(a) * r - 20, z = Math.sin(a) * r;
    const y = 60 + rnd() * 55;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    seeds.push({ x, y, z, vy: 1.0 + rnd() * 2.2, ph: rnd() * 6.28, sp: 0.5 + rnd() * 1.2 });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const tex = texture(64, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const gr = g.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,245,248,1)');
    gr.addColorStop(0.55, 'rgba(250,196,214,0.95)');
    gr.addColorStop(1, 'rgba(246,170,196,0)');
    g.fillStyle = gr;
    g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.45, h * 0.28, -0.4, 0, 6.283); g.fill();
  }, { wrap: THREE.ClampToEdgeWrapping });
  const mat = new THREE.PointsMaterial({
    size: 0.85, map: tex, transparent: true, depthWrite: false, opacity: 0.95,
    blending: THREE.NormalBlending, sizeAttenuation: true, color: 0xffd7e2,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.userData.seeds = seeds;
  return points;
}

/* ================================================================== *
 *  江上舟船
 * ================================================================== */
function buildBoats() {
  const group = new THREE.Group();
  const boats = [];
  const rnd = mulberry32(66);
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(26, 2.2, 7), new THREE.MeshToonMaterial({ color: i === 0 ? 0x8e3a2c : 0x2f5f7a }));
    hull.position.y = 1.1;
    b.add(hull);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(20, 3.4, 5.4), new THREE.MeshToonMaterial({ color: 0xe8e2d2 }));
    deck.position.y = 3.8;
    b.add(deck);
    for (let k = 0; k < 5; k++) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 5.5), new THREE.MeshBasicMaterial({ color: 0x24343c }));
      win.position.set(-8 + k * 4, 4.0, 0);
      b.add(win);
    }
    const x = -340 - rnd() * 90;
    const z = -300 + i * 260;
    b.position.set(x, 0.3, z);
    b.rotation.y = Math.PI / 2;
    group.add(b);
    boats.push({ obj: b, x, z, speed: 3 + rnd() * 3 });
  }
  group.userData.boats = boats;
  return group;
}

/* ================================================================== *
 *  广场灯笼与江雾
 * ================================================================== */
function buildPlazaProps() {
  const group = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const x = -96 + i * 13, z = i % 2 ? 22 : -22;
    const post = new THREE.Group();
    post.add(cyl(0.09, 0.12, 4.2, 6, MAT.darkWood, 0, 2.1, 0));
    const lan = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), new THREE.MeshToonMaterial({
      color: 0xd2452f, emissive: 0xff5a2a, emissiveIntensity: 0.2,
    }));
    lan.scale.y = 1.2;
    lan.position.y = 4.3;
    post.add(lan);
    post.position.set(x, 57, z);
    group.add(post);
  }
  // 香炉
  const burner = new THREE.Group();
  burner.add(cyl(1.1, 1.5, 1.2, 10, MAT.bronze, 0, 0.6, 0));
  const lid = new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.0, 10), MAT.bronze);
  lid.position.y = 1.7; burner.add(lid);
  burner.position.set(-36, 57, -22);
  group.add(burner);
  return group;
}

/* ================================================================== *
 *  统一更新
 * ================================================================== */
function updateProps(props, t, dt, camera, env) {
  const { cranes, petals, boats } = props;
  // 仙鹤盘旋
  for (const c of cranes.userData.list) {
    const a = t * c.speed + c.phase;
    const x = Math.cos(a) * c.radius;
    const z = Math.sin(a) * c.radius;
    const y = c.height + Math.sin(t * 0.6 + c.phase) * 2.2;
    c.obj.position.set(x, y, z);
    c.obj.rotation.y = -a - Math.PI / 2;
    const flap = Math.sin(t * 5.2 + c.phase) * 0.55;
    for (const w of c.obj.userData.wings) {
      w.pivot.rotation.x = w.s * (0.15 + flap * 0.6);
    }
  }
  // 花瓣
  const seeds = petals.userData.seeds;
  const arr = petals.geometry.attributes.position.array;
  for (let i = 0; i < seeds.length; i++) {
    const s = seeds[i];
    s.y -= s.vy * dt;
    s.x += Math.sin(t * 0.5 + s.ph) * dt * 1.6;
    s.z += Math.cos(t * 0.37 + s.ph) * dt * 1.2;
    if (s.y < 56) { s.y = 112 + Math.random() * 8; s.x = -120 + Math.random() * 210; s.z = -90 + Math.random() * 160; }
    arr[i * 3] = s.x; arr[i * 3 + 1] = s.y; arr[i * 3 + 2] = s.z;
  }
  petals.geometry.attributes.position.needsUpdate = true;
  petals.material.opacity = 0.55 + 0.35 * (1 - (env?.night || 0) * 0.3);
  // 舟
  for (const b of boats.userData.boats) {
    b.z += b.speed * dt;
    if (b.z > 900) b.z = -900;
    b.obj.position.set(b.x, 0.3 + Math.sin(t * 0.8 + b.x) * 0.15, b.z);
    b.obj.rotation.z = Math.sin(t * 0.7 + b.x) * 0.008;
  }
}
