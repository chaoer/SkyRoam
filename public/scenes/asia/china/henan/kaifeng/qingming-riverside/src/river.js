// 汴河水面与舟船：真实平面反射 + 雨纹、漕船、乘客船航线
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import * as TX from './textures.js';
import { clamp } from './util.js';
import { RIVER } from './world.js';

const WATER_SHADER = {
  name: 'BianheWater',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uTime: { value: 0 },
    uRain: { value: 0 },
    uSun: { value: new THREE.Vector3(0.5, 0.7, -0.4) },
    uFogColor: { value: new THREE.Color(0xd8d3c2) },
    uFogNear: { value: 34 },
    uFogFar: { value: 185 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorld;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      vUv = textureMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uRain;
    uniform vec3 uSun;
    uniform vec3 uFogColor;
    uniform float uFogNear;
    uniform float uFogFar;
    varying vec4 vUv;
    varying vec3 vWorld;

    float wave(vec2 p, vec2 dir, float freq, float speed, float t) {
      return sin(dot(p, dir) * freq + t * speed);
    }

    void main() {
      vec2 p = vWorld.xz;
      float t = uTime;
      vec2 n = vec2(0.0);
      n += vec2(0.86, 0.51) * wave(p, normalize(vec2(0.86, 0.51)), 0.55, 0.9, t) * 0.5;
      n += vec2(-0.62, 0.78) * wave(p, normalize(vec2(-0.62, 0.78)), 1.35, 1.5, t) * 0.3;
      n += vec2(0.2, -0.98) * wave(p, normalize(vec2(0.2, -0.98)), 2.7, 2.2, t) * 0.16;

      // 雨点涟漪
      if (uRain > 0.01) {
        vec2 cell = floor(p * 1.7);
        vec2 f = fract(p * 1.7) - 0.5;
        float h = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        float ph = fract(t * 1.25 + h * 9.0);
        float r = length(f);
        float ring = sin((r - ph * 0.55) * 46.0) * smoothstep(0.5, 0.02, r) * (1.0 - ph);
        n += vec2(ring, -ring) * 0.42;
      }
      n *= mix(0.35, 1.1, uRain);

      vec4 uvp = vUv;
      uvp.xy += n * 0.055 * uvp.w;
      vec3 refl = texture2DProj(tDiffuse, uvp).rgb;

      vec3 V = normalize(cameraPosition - vWorld);
      float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0);
      float k = clamp(0.14 + fres * 0.84, 0.0, 0.94);
      vec3 deep = color;
      vec3 col = mix(deep, refl, k);

      // 阳光碎金
      vec3 L = normalize(uSun);
      vec3 H = normalize(L + V);
      float spec = pow(max(dot(vec3(0.0, 1.0, 0.0), H), 0.0), 240.0);
      col += vec3(1.0, 0.9, 0.72) * spec * (0.85 - uRain * 0.6);

      // 雾
      float dist = length(cameraPosition - vWorld);
      float f = smoothstep(uFogNear, uFogFar, dist);
      col = mix(col, uFogColor, f);

      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
};

function scaleUV(g, su, sv) {
  const uv = g.attributes.uv;
  if (!uv) return;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  uv.needsUpdate = true;
}

export function buildRiver(scene, renderer) {
  /* ---------- 水面 ---------- */
  const wetGeo = new THREE.PlaneGeometry(320, 20.6);
  const water = new Reflector(wetGeo, {
    color: 0x33443f,
    textureWidth: 512,
    textureHeight: 512,
    clipBias: 0.0035,
    multisample: 0,
    shader: WATER_SHADER,
  });
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, RIVER.waterY, 0);
  water.matrixAutoUpdate = false;
  water.updateMatrix();
  water.matrixWorldNeedsUpdate = true;
  scene.add(water);

  // 反射每两帧更新一次，留出移动端余量
  const originalBefore = water.onBeforeRender;
  let rFrame = 0;
  water.onBeforeRender = function (r, s, c) {
    rFrame++;
    if ((rFrame & 1) === 0) originalBefore.call(this, r, s, c);
  };
  const wu = water.material.uniforms;

  /* ---------- 船材质 ---------- */
  const woodTex = TX.tex(TX.woodTexture());
  const matTex = TX.tex(TX.matTexture());
  const hullMat = new THREE.MeshStandardMaterial({ map: woodTex, color: 0xcdbba4, roughness: 0.78 });
  const deckMat = new THREE.MeshStandardMaterial({ map: woodTex, color: 0xbda98c, roughness: 0.8 });
  const cabinMat = new THREE.MeshStandardMaterial({ map: matTex, color: 0xa89272, roughness: 0.88 });
  const railMat = new THREE.MeshStandardMaterial({ map: woodTex, color: 0x8d7862, roughness: 0.8 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x3a3026, roughness: 0.9 });
  const clothMat = new THREE.MeshStandardMaterial({
    color: 0xc9b491, side: THREE.DoubleSide, roughness: 0.92,
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc9a887, roughness: 0.9 });
  const robeMat = new THREE.MeshStandardMaterial({ color: 0x4b4a44, roughness: 0.95 });
  const lanternMats = [];

  function makeLantern(parent, x, y, z, r = 0.13) {
    const lm = new THREE.MeshStandardMaterial({
      color: 0x3d2114, emissive: 0xff7c33, emissiveIntensity: 0, roughness: 0.7,
    });
    lanternMats.push(lm);
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), lm);
    m.position.set(x, y, z);
    m.scale.y = 1.25;
    parent.add(m);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.04, 8), darkMat);
    cap.position.set(x, y + r * 1.35, z);
    parent.add(cap);
    return m;
  }

  function makeBoat(scale, withCabin, withMast) {
    const g = new THREE.Group();
    const L = 11 * scale, W = 3.05 * scale, H = 1.0 * scale;

    const s = new THREE.Shape();
    s.moveTo(-L / 2, 0);
    s.quadraticCurveTo(-L * 0.42, W * 0.36, -L * 0.2, W * 0.5);
    s.lineTo(L * 0.16, W * 0.5);
    s.quadraticCurveTo(L * 0.42, W * 0.38, L / 2, 0);
    s.quadraticCurveTo(L * 0.42, -W * 0.38, L * 0.16, -W * 0.5);
    s.lineTo(-L * 0.2, -W * 0.5);
    s.quadraticCurveTo(-L * 0.42, -W * 0.36, -L / 2, 0);

    const hg = new THREE.ExtrudeGeometry(s, {
      depth: H, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.09, bevelSegments: 2, curveSegments: 10,
    });
    hg.rotateX(-Math.PI / 2);
    hg.translate(0, -H * 0.55, 0);
    scaleUV(hg, 0.22, 0.3);
    const hull = new THREE.Mesh(hg, hullMat);
    hull.castShadow = true;
    hull.receiveShadow = true;
    g.add(hull);

    const deckY = H * 0.42;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(L * 0.8, 0.06, W * 0.82), deckMat);
    deck.position.y = deckY;
    deck.receiveShadow = true;
    g.add(deck);

    // 船舷
    for (const sz of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(L * 0.66, 0.07, 0.08), railMat);
      rail.position.set(-L * 0.02, deckY + 0.06, sz * W * 0.41);
      rail.castShadow = true;
      g.add(rail);
    }
    // 船头压浪板
    {
      const bow = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, W * 0.55), railMat);
      bow.position.set(L * 0.4, deckY + 0.1, 0);
      g.add(bow);
    }

    if (withCabin) {
      const r = W * 0.36, len = L * 0.34;
      const cab = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 12, 1), cabinMat);
      cab.rotation.z = Math.PI / 2;
      cab.position.set(-L * 0.03, deckY + r * 0.3, 0);
      cab.castShadow = true;
      cab.receiveShadow = true;
      g.add(cab);
      // 篷门
      for (const sx of [-1, 1]) {
        const d = new THREE.Mesh(new THREE.BoxGeometry(0.05, r * 1.1, r * 1.3), darkMat);
        d.position.set(-L * 0.03 + sx * (len / 2 + 0.03), deckY + r * 0.55, 0);
        g.add(d);
      }
      // 船篷压条
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(len + 0.2, 0.05, 0.1), railMat);
      ridge.position.set(-L * 0.03, deckY + r * 1.3, 0);
      g.add(ridge);
      // 篷箍
      const hoopGeo = new THREE.TorusGeometry(r + 0.01, 0.022, 4, 18);
      for (let i = -1; i <= 1; i++) {
        const hoop = new THREE.Mesh(hoopGeo, railMat);
        hoop.position.set(-L * 0.03 + i * len * 0.32, deckY + r * 0.3, 0);
        hoop.rotation.y = Math.PI / 2;
        g.add(hoop);
      }
    } else {
      // 货舱围板与货物
      for (const sz of [-1, 1]) {
        const board = new THREE.Mesh(new THREE.BoxGeometry(L * 0.34, 0.26, 0.06), deckMat);
        board.position.set(-L * 0.08, deckY + 0.16, sz * W * 0.3);
        g.add(board);
      }
      for (let i = 0; i < 5; i++) {
        const cw = 0.7 + (i % 2) * 0.3;
        const crate = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.5, cw), i % 2 ? deckMat : darkMat);
        crate.position.set(-L * 0.22 + i * 0.75, deckY + 0.3, (i % 3 - 1) * 0.45);
        crate.castShadow = true;
        g.add(crate);
      }
    }

    // 尾橹
    {
      const oar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 3.4, 6), railMat);
      oar.position.set(-L * 0.44, deckY + 0.5, W * 0.34);
      oar.rotation.set(0.35, 0.15, 0.9);
      g.add(oar);
    }
    // 篙（置于篷后，避免遮挡视线）
    {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, L * 0.7, 5), railMat);
      pole.position.set(-L * 0.03, deckY + 0.5, -W * 0.34);
      pole.rotation.set(0.1, 0, Math.PI / 2 + 0.06);
      g.add(pole);
    }
    // 船夫与撑篙
    {
      const bx = -L * 0.35;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.95, 6), robeMat);
      body.position.set(bx, deckY + 0.5, 0.34);
      g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), skinMat);
      head.position.set(bx, deckY + 1.08, 0.34);
      g.add(head);
      const hat = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.15, 8), cabinMat);
      hat.position.set(bx, deckY + 1.22, 0.34);
      g.add(hat);
      const p0 = new THREE.Vector3(bx + 0.2, deckY + 1.15, 0.45);
      const p1 = new THREE.Vector3(-L * 0.53, -0.3, 0.95);
      const dir = p1.clone().sub(p0);
      const len = dir.length();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, len, 4), railMat);
      pole.position.copy(p0).addScaledVector(dir, 0.5);
      pole.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      g.add(pole);
      g.userData.pole = pole;
    }
    // 人字桅
    if (withMast) {
      const mast = new THREE.Group();
      mast.position.set(L * 0.16, deckY + 0.02, 0);
      for (const sz of [-1, 1]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 4.5, 5), railMat);
        pole.position.set(0, 2.25, sz * 0.55);
        pole.rotation.x = -sz * 0.24;
        mast.add(pole);
      }
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.15), railMat);
      bar.position.set(0, 2.9, 0);
      mast.add(bar);
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.12), railMat);
      top.position.set(0, 4.45, 0);
      mast.add(top);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.24), clothMat);
      flag.position.set(0.25, 4.2, 0);
      mast.add(flag);
      g.add(mast);
      g.userData.mast = mast;
    }
    // 灯笼
    makeLantern(g, L * 0.3, deckY + 1.56, -W * 0.32, 0.12 * scale);
    if (withCabin) makeLantern(g, -L * 0.3, deckY + 1.35, 0, 0.12 * scale);
    // 船头短杆（偏置，留出视线）
    {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.5, 5), railMat);
      m.position.set(L * 0.3, deckY + 0.72, -W * 0.32);
      g.add(m);
    }

    g.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = o.castShadow !== false;
        o.receiveShadow = true;
      }
    });
    return g;
  }

  /* ---------- 乘客船 ---------- */
  const rideBoat = makeBoat(1.16, true);
  scene.add(rideBoat);

  const rideCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(18, 0, -2.9),
    new THREE.Vector3(9, 0, -0.9),
    new THREE.Vector3(-6, 0, 0.6),
    new THREE.Vector3(-24, 0, 0.9),
    new THREE.Vector3(-46, 0, 1.1),
    new THREE.Vector3(-64, 0, -0.4),
    new THREE.Vector3(-71, 0, -3.4),
    new THREE.Vector3(-57, 0, -5.4),
    new THREE.Vector3(-34, 0, -3.4),
    new THREE.Vector3(-12, 0, -1.9),
    new THREE.Vector3(4, 0, -0.9),
    new THREE.Vector3(21, 0, -1.3),
    new THREE.Vector3(37, 0, -3.4),
    new THREE.Vector3(53, 0, -2.1),
    new THREE.Vector3(59, 0, 1.3),
    new THREE.Vector3(44, 0, 3.1),
    new THREE.Vector3(28, 0, 2.1),
  ], true, 'centripetal', 0.5);
  rideCurve.arcLengthDivisions = 400;
  const rideLen = Math.max(1, rideCurve.getLength());

  /* ---------- 往来货船 ---------- */
  const cargoBoat = makeBoat(1.0, false, true);
  scene.add(cargoBoat);
  const cargoCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-112, 0, 2.5),
    new THREE.Vector3(-60, 0, 4.6),
    new THREE.Vector3(0, 0, 5.6),
    new THREE.Vector3(60, 0, 4.6),
    new THREE.Vector3(112, 0, 2.6),
    new THREE.Vector3(112, 0, -1.2),
    new THREE.Vector3(60, 0, -3.4),
    new THREE.Vector3(0, 0, -4.0),
    new THREE.Vector3(-60, 0, -3.4),
    new THREE.Vector3(-112, 0, -1.2),
  ], true, 'centripetal', 0.5);
  cargoCurve.arcLengthDivisions = 500;
  const cargoLen = Math.max(1, cargoCurve.getLength());
  let cargoU = 0.12;

  /* ---------- 泊船 ---------- */
  const moor1 = makeBoat(0.92, false);
  moor1.position.set(-33, RIVER.waterY + 0.1, 7.2);
  moor1.rotation.y = Math.PI * 0.97;
  scene.add(moor1);
  const moor2 = makeBoat(0.88, true);
  moor2.position.set(47, RIVER.waterY + 0.1, -7.4);
  moor2.rotation.y = -0.12;
  scene.add(moor2);
  const moor3 = makeBoat(0.8, false);
  moor3.position.set(-61, RIVER.waterY + 0.1, -8.0);
  moor3.rotation.y = 0.16;
  scene.add(moor3);

  /* ---------- 状态 ---------- */
  const state = {
    riding: false,
    u: 0,
    mast: 0,
    eye: new THREE.Vector3(18, 1.4, -2.9),
    heading: 0,
    dock: new THREE.Vector3(18, 0, -2.9),
  };
  const tmpV = new THREE.Vector3();
  const tmpT = new THREE.Vector3();

  function poseBoat(boat, curve, u, t, bob = 1) {
    curve.getPointAt(u, tmpV);
    curve.getTangentAt(u, tmpT);
    const yaw = Math.atan2(-tmpT.z, tmpT.x);
    boat.position.set(tmpV.x, RIVER.waterY + 0.09 + Math.sin(t * 1.25 + u * 6) * 0.05 * bob, tmpV.z);
    boat.rotation.set(Math.sin(t * 0.95 + u * 4) * 0.013, yaw, Math.sin(t * 0.72 + 1.3) * 0.02);
    return yaw;
  }

  function update(t, dt) {
    wu.uTime.value = t;

    // 乘客船
    if (state.riding) {
      state.u = (state.u + (3.1 * dt) / rideLen) % 1;
    }
    const yaw = poseBoat(rideBoat, rideCurve, state.u, t);
    state.heading = yaw;
    // 船头座位
    const cx = Math.cos(yaw), sx = Math.sin(yaw);
    const lx = 2.55, ly = 2.0;
    state.eye.set(
      rideBoat.position.x + lx * cx,
      rideBoat.position.y + ly,
      rideBoat.position.z - lx * sx
    );

    // 货船：近桥放倒人字桅
    cargoU = (cargoU + (2.6 * dt) / cargoLen) % 1;
    poseBoat(cargoBoat, cargoCurve, cargoU, t + 3.1);
    const nearBridge = Math.abs(cargoBoat.position.x) < 16;
    state.mast += ((nearBridge ? 1 : 0) - state.mast) * Math.min(1, dt * 2.2);
    if (cargoBoat.userData.mast) cargoBoat.userData.mast.rotation.z = state.mast * 1.44;

    // 泊船轻晃
    moor1.position.y = RIVER.waterY + 0.1 + Math.sin(t * 1.1) * 0.03;
    moor1.rotation.z = Math.sin(t * 0.8) * 0.012;
    moor2.position.y = RIVER.waterY + 0.1 + Math.sin(t * 0.9 + 2) * 0.03;
    moor2.rotation.z = Math.sin(t * 0.7 + 1) * 0.012;
    moor3.position.y = RIVER.waterY + 0.1 + Math.sin(t * 1.2 + 4) * 0.028;
    moor3.rotation.z = Math.sin(t * 0.75 + 2) * 0.01;
  }

  function board() {
    state.riding = true;
    state.u = 0;
    poseBoat(rideBoat, rideCurve, 0, 0);
  }

  function leave(x, z) {
    state.riding = false;
    state.u = 0;
    poseBoat(rideBoat, rideCurve, 0, 0);
    // 就近上岸：靠近码头则回栈桥
    if (Math.abs(x - 18) < 7 && z < 0) return new THREE.Vector3(18, 0.42, -7.4);
    const side = z > 0 ? 1 : -1;
    return new THREE.Vector3(clamp(x, -86, 86), 0, side * 10.9);
  }

  function stagePass(targetX = 20) {
    let best = 0;
    let bestD = 1e9;
    for (let i = 0; i < 720; i++) {
      const u = i / 720;
      const p = cargoCurve.getPointAt(u);
      if (p.z > -1) continue;
      const d = Math.abs(p.x - targetX);
      if (d < bestD) { bestD = d; best = u; }
    }
    cargoU = best;
    poseBoat(cargoBoat, cargoCurve, cargoU, 0);
  }

  const dayDeep = new THREE.Color(0x33453f);
  const rainDeep = new THREE.Color(0x2b3336);
  const duskDeep = new THREE.Color(0x0f1a26);

  function setAtmosphere(wet, dusk, sunDir, fogColor, fogNear, fogFar) {
    wu.uRain.value = wet;
    wu.uSun.value.copy(sunDir);
    wu.uFogColor.value.copy(fogColor);
    wu.uFogNear.value = fogNear;
    wu.uFogFar.value = fogFar;
    wu.color.value.copy(dayDeep).lerp(rainDeep, wet).lerp(duskDeep, dusk);
    for (const m of lanternMats) m.emissiveIntensity = dusk * 3.0;
  }

  function dockInfo() {
    return {
      riding: state.riding,
      boat: rideBoat.position,
      eye: state.eye,
      heading: state.heading,
    };
  }

  return {
    water,
    update,
    board,
    leave,
    setAtmosphere,
    dockInfo,
    get riding() {
      return state.riding;
    },
    get boatPosition() {
      return rideBoat.position;
    },
    get eye() {
      return state.eye;
    },
    get heading() {
      return state.heading;
    },
    get cargoX() {
      return cargoBoat.position.x;
    },
    get rideX() {
      return rideBoat.position.x;
    },
    stagePass,
  };
}
