// 飞天、飘带、落花
import * as THREE from 'three';
import { drawApsara } from './patterns.js';
import { canvas, mulberry32, smoothstep, clamp, lerp, TAU } from './util.js';

const START = 39.2;
const WELL = new THREE.Vector3(0, 7.335, -9);

function makePetalTexture() {
  const S = 64;
  const c = canvas(S, S);
  const x = c.getContext('2d');
  x.clearRect(0, 0, S, S);
  const g = x.createRadialGradient(32, 26, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,244,228,1)');
  g.addColorStop(.45, 'rgba(244,190,190,.95)');
  g.addColorStop(1, 'rgba(210,120,120,0)');
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(32, 4);
  x.bezierCurveTo(54, 18, 54, 44, 32, 60);
  x.bezierCurveTo(10, 44, 10, 18, 32, 4);
  x.fill();
  x.strokeStyle = 'rgba(190,110,100,.4)';
  x.beginPath(); x.moveTo(32, 10); x.lineTo(32, 52); x.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildApsaras() {
  const group = new THREE.Group();
  group.name = 'apsaras';
  const r = mulberry32(909);

  const anchors = [
    new THREE.Vector3(-.54, 7.334, -9.53),
    new THREE.Vector3(.54, 7.334, -9.53),
    new THREE.Vector3(-.54, 7.334, -8.47),
    new THREE.Vector3(.54, 7.334, -8.47)
  ];
  const apsaras = [];
  const flatQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
  for (let i = 0; i < 4; i++) {
    const texCanvas = drawApsara(512, 512, i, 41 + i * 7);
    const tex = new THREE.CanvasTexture(texCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      toneMapped: true
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), mat);
    mesh.renderOrder = 3;
    group.add(mesh);
    const phase = i / 4 * TAU + .35;
    apsaras.push({ mesh, mat, phase, idx: i });
  }
  // 初始平贴
  apsaras.forEach((a, i) => {
    a.mesh.position.copy(anchors[i]);
    a.mesh.quaternion.copy(flatQ);
    a.mesh.rotateY(0);
  });

  // ——— 飘带 ———
  const NSEG = 54;
  const ribbons = [];
  const ribbonColors = [
    new THREE.Color(0xf3e5c8), new THREE.Color(0x86a7ad),
    new THREE.Color(0xe0b47a), new THREE.Color(0x9fc0b0)
  ];
  for (let i = 0; i < 4; i++) {
    for (let k = 0; k < 2; k++) {
      const geo = new THREE.BufferGeometry();
      const pos = new Float32Array((NSEG + 1) * 2 * 3);
      const uv = new Float32Array((NSEG + 1) * 2 * 2);
      const idx = [];
      for (let s = 0; s <= NSEG; s++) {
        uv[s * 4] = 0; uv[s * 4 + 1] = 1 - s / NSEG;
        uv[s * 4 + 2] = 1; uv[s * 4 + 3] = 1 - s / NSEG;
        if (s < NSEG) {
          const a = s * 2, b = s * 2 + 1, c = (s + 1) * 2, d = (s + 1) * 2 + 1;
          idx.push(a, c, b, b, c, d);
        }
      }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.setIndex(idx);
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: ribbonColors[(i + k) % 4].clone() },
          uOpacity: { value: 0 }
        },
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `varying vec2 vUv; uniform vec3 uColor; uniform float uOpacity;
          void main(){
            float a = pow(vUv.y, 1.5) * uOpacity;
            float edge = smoothstep(0.0,0.3,vUv.x)*smoothstep(1.0,0.7,vUv.x);
            gl_FragColor = vec4(uColor, a*edge);
          }`
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 4;
      group.add(mesh);
      ribbons.push({ mesh, mat, geo, i, k });
    }
  }

  // ——— 落花 ———
  const petalTex = makePetalTexture();
  const petalCount = 240;
  const pGeo = new THREE.PlaneGeometry(.1, .16);
  const pMat = new THREE.MeshBasicMaterial({
    map: petalTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: .95, fog: false
  });
  const petals = new THREE.InstancedMesh(pGeo, pMat, petalCount);
  petals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const pr = mulberry32(313);
  const petalData = [];
  for (let i = 0; i < petalCount; i++) {
    petalData.push({
      x: (pr() - .5) * 1.7,
      z: (pr() - .5) * 1.7,
      speed: .32 + pr() * .3,
      drift: (pr() - .5) * .35,
      phase: pr() * TAU,
      spin: .6 + pr() * 1.8,
      delay: pr() * 7.0,
      size: .7 + pr() * .9,
      tint: [new THREE.Color(0xf4d9d0), new THREE.Color(0xe8c3b0), new THREE.Color(0xf7efe0)][i % 3]
    });
    petals.setColorAt(i, petalData[i].tint);
  }
  petals.instanceColor.needsUpdate = true;
  petals.frustumCulled = false;
  group.add(petals);

  // ——— 路径 ———
  const bowlTargets = [];
  function setBowlTargets(v) { bowlTargets.splice(0, bowlTargets.length, ...v); }

  function orbitPos(i, t) {
    const ph = i / 4 * TAU + .35;
    const ang = ph + (t - 40.2) * .58;
    const rad = 1.16 + .16 * Math.sin(t * 1.05 + i * 1.9);
    return new THREE.Vector3(
      Math.cos(ang) * rad,
      6.45 + .5 * Math.sin(t * .82 + i * 1.4),
      -9 + Math.sin(ang) * rad
    );
  }

  function pathPos(i, t) {
    if (t <= START) return anchors[i].clone();
    if (t < 40.2) {
      const e = smoothstep(START, 40.2, t);
      return anchors[i].clone().lerp(orbitPos(i, 40.2), e);
    }
    if (t < 48.0) return orbitPos(i, t);
    if (!bowlTargets.length) return orbitPos(i, 48);
    if (t < 49.4) {
      const e = smoothstep(48, 49.4, t);
      return orbitPos(i, 48).lerp(new THREE.Vector3(0, 8.15, -9), e);
    }
    if (t < 55.0) {
      const e = smoothstep(49.4, 55.0, t);
      return new THREE.Vector3(0, 8.15, -9).lerp(bowlTargets[i] || new THREE.Vector3(0, 50, -20), e);
    }
    return (bowlTargets[i] || new THREE.Vector3(0, 50, -20)).clone();
  }

  const qCam = new THREE.Quaternion();
  const qRoll = new THREE.Quaternion();
  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const ribbonUp = new THREE.Vector3(0, 1, 0);

  function update(t, camera, cameraQuat) {
    const awake = smoothstep(39.2, 41.0, t);
    const toSky = smoothstep(48.6, 49.6, t);
    const ribbonOn = smoothstep(40.2, 41.4, t) * (1 - smoothstep(47.9, 49.2, t));
    apsaras.forEach((a, i) => {
      const p = pathPos(i, t);
      a.mesh.position.copy(p);
      // 姿态：从平贴转到面向镜头
      qCam.copy(cameraQuat || camera.quaternion);
      qRoll.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.sin(t * .7 + i * 1.7) * .22);
      qCam.multiply(qRoll);
      a.mesh.quaternion.copy(flatQ).slerp(qCam, smoothstep(39.4, 41.6, t));
      // 尺寸与透明度
      let sc = 1.0;
      if (t < 40.2) sc = 1.0;
      else if (t < 48) sc = 1.0 + .28 * smoothstep(40.2, 42, t);
      else if (t < 55) sc = 1.28 * (1 - .96 * smoothstep(49.4, 55, t));
      a.mesh.scale.setScalar(sc);
      a.mat.opacity = 1 - smoothstep(54.2, 55.0, t);
      a.mesh.visible = t < 55.05;
    });

    // 飘带
    const dt = .042;
    ribbons.forEach(rb => {
      rb.mat.uniforms.uOpacity.value = ribbonOn * (rb.k === 0 ? .62 : .45);
      if (ribbonOn <= .001) { rb.mesh.visible = false; return; }
      rb.mesh.visible = true;
      const posAttr = rb.geo.attributes.position;
      const width0 = rb.k === 0 ? .09 : .065;
      for (let s = 0; s <= NSEG; s++) {
        const ts = t - s * dt * (rb.k === 0 ? 1 : .82);
        const p = pathPos(rb.i, Math.max(START, ts));
        // 波动
        const wob = Math.sin(s * .32 + t * 2.4 + rb.i + rb.k * 2.2);
        const wob2 = Math.cos(s * .19 - t * 1.7 + rb.i * 2);
        p.x += wob * .035 * (s / NSEG) + wob2 * .02;
        p.y += wob2 * .045 * (s / NSEG);
        p.z += wob * .03 * (s / NSEG);
        const pPrev = pathPos(rb.i, Math.max(START, ts + dt));
        const pNext = pathPos(rb.i, Math.max(START, ts - dt));
        const tangent = pNext.sub(pPrev);
        if (tangent.lengthSq() < 1e-8) tangent.set(0, 1, 0);
        tangent.normalize();
        const side = new THREE.Vector3().crossVectors(tangent, ribbonUp);
        if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
        side.normalize();
        // 绕路径扭转
        const twist = s * .22 + t * 1.8 + rb.i * 1.3 + rb.k * Math.PI;
        side.applyAxisAngle(tangent, twist);
        const w = width0 * (1 - .72 * s / NSEG);
        const head = t - s * dt;
        const vis = smoothstep(47.7, 49.4, t) > .98 ? 0 : 1;
        posAttr.setXYZ(s * 2, p.x - side.x * w, p.y - side.y * w, p.z - side.z * w);
        posAttr.setXYZ(s * 2 + 1, p.x + side.x * w, p.y + side.y * w, p.z + side.z * w);
      }
      posAttr.needsUpdate = true;
    });

    // 落花
    petals.visible = t > 40;
    if (t > 40) {
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      const sc = new THREE.Vector3();
      for (let i = 0; i < petalCount; i++) {
        const d = petalData[i];
        const life = 7.2;
        let local = (t - 40 - d.delay) % life;
        if (local < 0) local += life;
        const fall = Math.max(0, local);
        const y = 7.28 - fall * d.speed - .02 * i;
        const alive = t > 40 + d.delay - life && y > 1.2 && t < 54.5;
        if (!alive) {
          m.makeScale(0, 0, 0);
          petals.setMatrixAt(i, m);
          continue;
        }
        const ang = fall * d.drift + d.phase;
        const px = d.x + Math.sin(ang * 2.2) * .28 * fall ** .3 + d.drift * fall * .4;
        const pz = d.z + Math.cos(ang * 1.7) * .24 * fall ** .3;
        // 落地后微停在低处
        const yy = Math.max(.12, y);
        e.set(fall * d.spin + d.phase, ang * 1.4, Math.sin(fall + d.phase) * 1.5);
        q.setFromEuler(e);
        const s = d.size * (1 - smoothstep(3.6, 1.2, yy) * .55) * (1 - smoothstep(53, 54.5, t));
        sc.set(s, s, s);
        m.compose(new THREE.Vector3(px, yy, pz), q, sc);
        petals.setMatrixAt(i, m);
      }
      petals.instanceMatrix.needsUpdate = true;
    }
  }

  return { group, update, setBowlTargets, anchors };
}
