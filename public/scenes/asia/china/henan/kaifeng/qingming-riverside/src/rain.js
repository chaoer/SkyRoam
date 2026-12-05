// 时雨： GPU 驱动的雨丝
import * as THREE from 'three';
import { rr, rnd } from './util.js';

export function buildRain(scene) {
  const N = 2600;
  const pos = new Float32Array(N * 2 * 3);
  const off = new Float32Array(N * 2);
  const seed = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    const x = rr(-38, 38);
    const y = rr(0, 34);
    const z = rr(-38, 38);
    const s = rnd();
    for (let k = 0; k < 2; k++) {
      const j = i * 2 + k;
      pos[j * 3] = x;
      pos[j * 3 + 1] = y;
      pos[j * 3 + 2] = z;
      off[j] = k;
      seed[j] = s;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aOff', new THREE.BufferAttribute(off, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uAmount: { value: 0 },
      uColor: { value: new THREE.Color(0xd2dade) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uAmount;
      attribute float aOff;
      attribute float aSeed;
      varying float vA;
      void main() {
        vec3 p = position;
        float H = 34.0;
        float sp = 17.0 + aSeed * 11.0;
        float y = mod(p.y - uTime * sp, H);
        p.y = y + aOff * (0.55 + aSeed * 0.55);
        p.x += sin(uTime * 0.7 + p.z * 0.23 + aSeed * 6.28) * 0.45;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float d = length(mv.xyz);
        vA = uAmount
          * (0.10 + 0.55 * (1.0 - smoothstep(2.0, 44.0, d)))
          * smoothstep(0.0, 1.5, y)
          * (1.0 - smoothstep(H - 8.0, H, y));
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vA;
      void main() {
        if (vA < 0.004) discard;
        gl_FragColor = vec4(uColor, vA * 0.45);
      }
    `,
    transparent: true,
    depthWrite: false,
  });

  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  lines.visible = false;
  scene.add(lines);

  function update(t, camPos, amount) {
    mat.uniforms.uTime.value = t;
    mat.uniforms.uAmount.value = amount;
    lines.visible = amount > 0.012;
    if (lines.visible) {
      lines.position.set(camPos.x, Math.max(0, camPos.y - 13), camPos.z);
    }
  }

  return { update };
}
