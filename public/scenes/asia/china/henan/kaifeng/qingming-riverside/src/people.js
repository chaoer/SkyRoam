// 街市行人：一个 InstancedMesh 出行人潮
import * as THREE from 'three';
import { rr, rnd, pick } from './util.js';
import { bridgeY } from './world.js';

const ROBES = [0x333f50, 0x4c463e, 0x6f6450, 0x8f8671, 0x5a4034, 0x3c4a41, 0x655749, 0x7c7060, 0x2f3742, 0x8a7458];

export function buildPeople(scene) {
  let watchOn = false;
  let watchAmt = 0;
  const N = 152;
  const bodyGeo = new THREE.CylinderGeometry(0.14, 0.2, 0.92, 6);
  bodyGeo.translate(0, 0.46, 0);
  const headGeo = new THREE.SphereGeometry(0.108, 8, 6);
  const hatGeo = new THREE.ConeGeometry(0.22, 0.12, 8);

  const bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xa98c6d, roughness: 0.9 });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0x6f6248, roughness: 0.92 });

  const body = new THREE.InstancedMesh(bodyGeo, bodyMat, N);
  const head = new THREE.InstancedMesh(headGeo, headMat, N);
  const hat = new THREE.InstancedMesh(hatGeo, hatMat, N);
  body.castShadow = head.castShadow = hat.castShadow = true;
  body.frustumCulled = head.frustumCulled = hat.frustumCulled = false;

  const people = [];
  const col = new THREE.Color();

  // 两岸街市
  for (let i = 0; i < 90; i++) {
    const side = rnd() < 0.5 ? -1 : 1;
    people.push({
      mode: 'x',
      x: rr(-88, 88),
      z: side * rr(10.9, 21.2),
      dir: rnd() < 0.5 ? 1 : -1,
      speed: rr(0.55, 1.35),
      phase: rr(0, 6.28),
      yaw: 0,
      s: rr(0.92, 1.1),
      hat: rnd() < 0.78,
      color: pick(ROBES),
      y: 0,
    });
  }
  // 虹桥上的过客
  for (let i = 0; i < 28; i++) {
    people.push({
      mode: 'z',
      x: rr(-3.3, 3.3),
      z: rr(-12, 12),
      dir: rnd() < 0.5 ? 1 : -1,
      speed: rr(0.5, 1.0),
      phase: rr(0, 6.28),
      yaw: 0,
      s: rr(0.9, 1.08),
      hat: rnd() < 0.82,
      color: pick(ROBES),
      y: 0,
    });
  }
  // 看热闹的闲人
  const idleSpots = [
    [18, -7.2, 0.42], [17.2, -8.2, 0.42], [-2.8, -12.4, 0], [3.0, -12.6, 0],
    [-2.6, 12.4, 0], [2.4, 12.7, 0], [12.0, -15.6, 0], [-12.8, -14.2, 0],
    [11.8, 14.3, 0], [-11.2, 15.4, 0], [30.5, -15.8, 0], [42.5, -14.2, 0],
    [37.5, -11.3, 0], [-24.5, -14.6, 0], [7.6, 10.8, 0], [-6.5, 12.8, 0],
    [40.5, 13.2, 0], [-35.5, 12.4, 0], [52, -13.4, 0], [-52, 14.2, 0],
    [-18, -12.8, 0], [5.2, -14.8, 0], [-5.6, 13.2, 0], [5.8, 15.4, 0],
    [-30, 13.6, 0], [26, 12.6, 0], [-42, -13.8, 0], [17.8, -12.9, 0],
    [-2.2, 15.2, 0], [2.2, -16.2, 0], [-55, -12.2, 0], [62, 13.8, 0],
  ];
  for (let i = 0; i < 34; i++) {
    const [x, z, y] = idleSpots[i % idleSpots.length];
    people.push({
      mode: 'idle',
      x: x + rr(-0.6, 0.6),
      z: z + rr(-0.5, 0.5),
      dir: 0,
      speed: 0,
      phase: rr(0, 6.28),
      yaw: rr(0, Math.PI * 2),
      s: rr(0.9, 1.08),
      hat: rnd() < 0.5,
      color: pick(ROBES),
      y,
      pier: Math.abs(y - 0.42) < 0.01,
    });
  }

  // 出生点附近留出空位，避免第一眼被行人挡住
  people.forEach((p) => {
    if (p.mode === 'x' && Math.abs(p.x - 26) < 7 && p.z > -20 && p.z < -9.5) {
      p.x += p.x > 26 ? 8 : -8;
    }
    if (p.mode === 'idle' && Math.hypot(p.x - 26, p.z + 11.4) < 5) {
      p.x += p.x > 26 ? 6 : -6;
    }
  });

  people.forEach((p, i) => {
    col.setHex(p.color);
    body.setColorAt(i, col);
  });
  if (body.instanceColor) body.instanceColor.needsUpdate = true;
  scene.add(body, head, hat);

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();

  function update(t, dt) {
    watchAmt += ((watchOn ? 1 : 0) - watchAmt) * Math.min(1, dt * 2.4);
    for (let i = 0; i < people.length; i++) {
      const p = people[i];
      if (p.mode === 'x') {
        p.x += p.dir * p.speed * dt;
        if (p.x > 92) p.x = -92;
        else if (p.x < -92) p.x = 92;
        p.y = 0;
        p.yaw = p.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      } else if (p.mode === 'z') {
        p.z += p.dir * p.speed * dt;
        if (p.z > 12.9) { p.z = 12.9; p.dir = -1; }
        else if (p.z < -12.9) { p.z = -12.9; p.dir = 1; }
        p.y = bridgeY(p.z);
        p.yaw = p.dir > 0 ? Math.PI : 0;
      } else {
        p.yaw += Math.sin(t * 0.4 + p.phase) * 0.0006;
      }

      const walk = p.mode === 'idle' ? 0 : 1;
      const bob = Math.abs(Math.sin(t * p.speed * 4.6 + p.phase)) * 0.026 * walk
        + Math.sin(t * 0.9 + p.phase) * 0.008;
      const sway = Math.sin(t * p.speed * 4.6 + p.phase) * 0.035 * walk;

      // 桥上探身看船
      let lean = 0;
      if (watchAmt > 0.01 && p.mode === 'z' && Math.abs(p.z) < 7) {
        lean = -(p.x >= 0 ? 1 : -1) * 0.42 * watchAmt;
      }

      q.setFromEuler(e.set(0, p.yaw + sway, lean));
      scl.set(p.s, p.s, p.s);
      m4.compose(pos.set(p.x, p.y + bob, p.z), q, scl);
      body.setMatrixAt(i, m4);

      const hx = p.x - Math.sin(lean) * 0.95 * p.s;
      const hy = p.y + bob + Math.cos(lean) * 1.02 * p.s;
      q.setFromEuler(e.set(0, p.yaw, lean));
      m4.compose(pos.set(hx, hy, p.z), q, scl);
      head.setMatrixAt(i, m4);

      const hs = p.hat ? p.s : 0.0001;
      scl.set(hs, hs, hs);
      m4.compose(pos.set(hx - Math.sin(lean) * 0.11, hy + 0.11 * p.s, p.z), q, scl);
      hat.setMatrixAt(i, m4);
      scl.set(p.s, p.s, p.s);
    }
    body.instanceMatrix.needsUpdate = true;
    head.instanceMatrix.needsUpdate = true;
    hat.instanceMatrix.needsUpdate = true;
  }

  function setWatch(on) {
    watchOn = !!on;
  }

  return { update, count: people.length, setWatch };
}
