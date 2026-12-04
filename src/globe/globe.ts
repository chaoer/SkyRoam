import * as THREE from 'three';
import { COLORS, EARTH_RADIUS } from '../config';
import { createBorders } from './borders';
import { createLand } from './land';

const LINEAR_TO_SRGB = /* glsl */ `
vec3 linearToSrgb(vec3 c) {
  return mix(1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, 12.92 * c, step(c, vec3(0.0031308)));
}
`;

function createOcean(): THREE.Mesh {
  const geometry = new THREE.SphereGeometry(EARTH_RADIUS, 128, 96);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uDeep: { value: new THREE.Color(COLORS.oceanDeep) },
      uShallow: { value: new THREE.Color(COLORS.oceanShallow) },
      uAccent: { value: new THREE.Color(0x74d6e6) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uAccent;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      ${LINEAR_TO_SRGB}
      void main() {
        vec3 n = normalize(vNormal);
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fres = pow(1.0 - clamp(dot(n, viewDir), 0.0, 1.0), 2.1);
        float h = clamp(n.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uDeep, uShallow, smoothstep(0.2, 0.95, h));
        col = mix(col, uAccent, fres * 0.5);
        gl_FragColor = vec4(linearToSrgb(col), 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'ocean';
  return mesh;
}

function createAtmosphere(): THREE.Mesh {
  const geometry = new THREE.SphereGeometry(EARTH_RADIUS * 1.16, 96, 64);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(COLORS.atmosphere) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      ${LINEAR_TO_SRGB}
      void main() {
        vec3 n = normalize(vNormal);
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float rim = pow(clamp(1.0 - abs(dot(n, viewDir)), 0.0, 1.0), 2.6);
        float intensity = clamp(rim * 0.9, 0.0, 1.0);
        gl_FragColor = vec4(linearToSrgb(uColor), intensity * 0.75);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.BackSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'atmosphere';
  mesh.renderOrder = 3;
  return mesh;
}

function createStars(): THREE.Points {
  const count = 1400;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const base = new THREE.Color(COLORS.star);
  const tmp = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const u = Math.random() * 2 - 1;
    const phi = Math.random() * Math.PI * 2;
    const r = 12 + Math.random() * 34;
    const s = Math.sqrt(1 - u * u);
    positions[i * 3] = Math.cos(phi) * s * r;
    positions[i * 3 + 1] = u * r;
    positions[i * 3 + 2] = Math.sin(phi) * s * r;
    tmp.copy(base).multiplyScalar(0.55 + Math.random() * 0.45);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({
    size: 0.085,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const points = new THREE.Points(geometry, material);
  points.name = 'stars';
  points.renderOrder = 0;
  return points;
}

export interface Globe {
  group: THREE.Group;
  ready: boolean;
}

export async function createGlobe(scene: THREE.Scene): Promise<Globe> {
  const group = new THREE.Group();

  const ocean = createOcean();
  group.add(ocean);

  const atmosphere = createAtmosphere();
  group.add(atmosphere);

  const stars = createStars();
  scene.add(stars);

  // 光照：更亮的卡通观感，避免地球整体发暗。
  const hemi = new THREE.HemisphereLight(0xe6fbff, 0x2a4a3c, 1.35);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff3d9, 1.7);
  sun.position.set(4.5, 3.2, 5.5);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0x7fc9dd, 0.6);
  fill.position.set(-5, -2, -4);
  scene.add(fill);
  scene.add(new THREE.AmbientLight(0xffffff, 0.18));

  scene.add(group);

  const land = await createLand();
  if (land) group.add(land.group);

  const borders = await createBorders();
  if (borders) group.add(borders);

  return { group, ready: land !== null };
}
