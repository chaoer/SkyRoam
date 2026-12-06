import * as THREE from 'three';
import { COLORS, EARTH_RADIUS } from '../config';
import { createBorders } from './borders';
import { createLand } from './land';

const LINEAR_TO_SRGB = /* glsl */ `
vec3 linearToSrgb(vec3 c) {
  return mix(1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, 12.92 * c, step(c, vec3(0.0031308)));
}
`;

const SUN_DIR = new THREE.Vector3(3.4, 2.8, 7.4).normalize();

/** 屏幕空间大气辉光：一块始终朝向相机的柔光贴片，贴在星球轮廓外侧。 */
function createAtmosphereGlow(): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D 不可用');
  const gradient = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
  gradient.addColorStop(0, 'rgba(120, 230, 255, 0)');
  gradient.addColorStop(0.5, 'rgba(120, 230, 255, 0)');
  gradient.addColorStop(0.535, 'rgba(150, 245, 255, 0.5)');
  gradient.addColorStop(0.58, 'rgba(105, 230, 255, 0.34)');
  gradient.addColorStop(0.66, 'rgba(65, 185, 240, 0.15)');
  gradient.addColorStop(0.78, 'rgba(40, 120, 190, 0.05)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 512, 512);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  const material = new THREE.SpriteMaterial({
    map: texture,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    opacity: 0.62,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(3.7, 3.7, 1);
  sprite.renderOrder = -2;
  sprite.name = 'atmosphere-glow';
  return sprite;
}

/** 深空背景：上冷下暖的夜蓝渐变，加一层非常克制的星云辉光。 */
function createSky(): THREE.Mesh {
  const geometry = new THREE.SphereGeometry(150, 48, 32);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    uniforms: {
      uTop: { value: new THREE.Color(0x01040b) },
      uMid: { value: new THREE.Color(0x04101c) },
      uBottom: { value: new THREE.Color(0x071a27) },
      uGlow: { value: new THREE.Color(0x1d5a72) },
      uWarm: { value: new THREE.Color(0x3a2a3f) },
      uSunDir: { value: SUN_DIR.clone() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uBottom;
      uniform vec3 uGlow;
      uniform vec3 uWarm;
      uniform vec3 uSunDir;
      varying vec3 vDir;
      ${LINEAR_TO_SRGB}
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y * 0.5 + 0.5;
        vec3 col = mix(uBottom, uMid, smoothstep(0.12, 0.58, h));
        col = mix(col, uTop, smoothstep(0.55, 1.0, h));
        float sun = pow(max(dot(d, uSunDir), 0.0), 6.0);
        col += uGlow * sun * 0.08;
        col += uWarm * pow(max(dot(d, vec3(-0.4, -0.1, 0.9)), 0.0), 3.0) * 0.03;
        float horizon = pow(1.0 - abs(d.y), 10.0);
        col += vec3(0.02, 0.055, 0.07) * horizon * 0.36;
        gl_FragColor = vec4(linearToSrgb(col), 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'sky';
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}

interface StarField {
  group: THREE.Group;
  material: THREE.ShaderMaterial;
}

function createStarPoints(
  count: number,
  radiusMin: number,
  radiusMax: number,
  sizeMin: number,
  sizeMax: number,
  opacity: number,
  band = 0,
): StarField {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const warm = new THREE.Color(0xfff3d6);
  const cool = new THREE.Color(0xbfe4ff);
  const tint = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const u = Math.random() * 2 - 1;
    const phi = Math.random() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    let x = Math.cos(phi) * s;
    let y = u;
    let z = Math.sin(phi) * s;
    if (band > 0) {
      // 让星点向赤道带收拢，再整体倾斜，形成一条淡银河。
      y *= band;
      const len = Math.hypot(x, y, z) || 1;
      x /= len;
      y /= len;
      z /= len;
    }
    const r = radiusMin + Math.random() * (radiusMax - radiusMin);
    positions[i * 3] = x * r;
    positions[i * 3 + 1] = y * r;
    positions[i * 3 + 2] = z * r;
    const t = Math.random();
    tint.copy(cool).lerp(warm, t * t);
    const brightness = 0.55 + Math.random() * 0.45;
    colors[i * 3] = tint.r * brightness;
    colors[i * 3 + 1] = tint.g * brightness;
    colors[i * 3 + 2] = tint.b * brightness;
    sizes[i] = sizeMin + Math.pow(Math.random(), 2.2) * (sizeMax - sizeMin);
    phases[i] = Math.random() * Math.PI * 2;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      varying vec3 vColor;
      varying float vTwinkle;
      uniform float uTime;
      void main() {
        vColor = color;
        vTwinkle = 0.62 + 0.38 * sin(uTime * 0.7 + aPhase * 3.1);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * (52.0 / max(1.0, -mv.z));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vTwinkle;
      ${LINEAR_TO_SRGB}
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        float core = smoothstep(0.5, 0.05, d);
        float halo = smoothstep(0.5, 0.0, d) * 0.34;
        float a = (core + halo) * vTwinkle * uOpacity;
        if (a < 0.01) discard;
        gl_FragColor = vec4(linearToSrgb(vColor), a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  const group = new THREE.Group();
  group.add(points);
  return { group, material };
}

function createStars(): StarField[] {
  const field = createStarPoints(2600, 22, 62, 0.45, 2.3, 0.95);
  const galaxy = createStarPoints(1800, 26, 66, 0.3, 1.1, 0.42, 0.16);
  galaxy.group.rotation.set(0.62, 0.2, 0.35);
  const dust = createStarPoints(500, 24, 58, 0.5, 1.6, 0.28, 0.1);
  dust.group.rotation.set(0.62, 0.2, 0.35);
  return [field, galaxy, dust];
}

function createOcean(): { mesh: THREE.Mesh; material: THREE.ShaderMaterial } {
  const geometry = new THREE.SphereGeometry(EARTH_RADIUS, 160, 120);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uDeep: { value: new THREE.Color(COLORS.oceanDeep) },
      uShallow: { value: new THREE.Color(COLORS.oceanShallow) },
      uAccent: { value: new THREE.Color(COLORS.oceanAccent) },
      uSunDir: { value: SUN_DIR.clone() },
      uTime: { value: 0 },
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
      uniform vec3 uSunDir;
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      ${LINEAR_TO_SRGB}
      void main() {
        vec3 n = normalize(vNormal);
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fres = pow(1.0 - clamp(dot(n, viewDir), 0.0, 1.0), 3.0);
        float day = smoothstep(-0.45, 0.55, dot(n, uSunDir));

        float lat = asin(clamp(n.y, -1.0, 1.0));
        float lon = atan(-n.z, n.x);
        float wave =
          sin(lon * 9.0 + lat * 14.0 + uTime * 0.18) * 0.5 +
          sin(lon * 23.0 - lat * 7.0 - uTime * 0.26) * 0.3 +
          sin(lat * 31.0 + lon * 3.0 + uTime * 0.11) * 0.2;
        vec3 waveN = normalize(n + vec3(wave, wave * 0.6, wave) * 0.012);

        vec3 halfDir = normalize(viewDir + uSunDir);
        float glint = pow(max(dot(waveN, halfDir), 0.0), 90.0) * 0.7;
        float sheen = pow(max(dot(waveN, halfDir), 0.0), 14.0) * 0.08;

        vec3 col = mix(uDeep, uShallow, smoothstep(-0.65, 0.8, lat) * 0.42 + 0.32);
        col = mix(col, uAccent, fres * 0.42);
        col += vec3(1.0, 0.95, 0.84) * glint * day;
        col += uAccent * sheen * day;
        col *= mix(0.66, 1.0, day);
        col *= 0.95 + 0.05 * sin(lat * 18.0 + uTime * 0.05);
        gl_FragColor = vec4(linearToSrgb(col), 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'ocean';
  return { mesh, material };
}

function createAtmosphere(): THREE.Mesh {
  const geometry = new THREE.SphereGeometry(EARTH_RADIUS * 1.018, 96, 64);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(COLORS.atmosphere) },
      uWarm: { value: new THREE.Color(COLORS.atmosphereWarm) },
      uSunDir: { value: SUN_DIR.clone() },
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
      uniform vec3 uWarm;
      uniform vec3 uSunDir;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      ${LINEAR_TO_SRGB}
      void main() {
        vec3 n = normalize(vNormal);
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float rim = pow(1.0 - clamp(dot(n, viewDir), 0.0, 1.0), 2.6);
        float sun = clamp(dot(n, uSunDir) * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uColor, uWarm, pow(sun, 2.4) * 0.28);
        float alpha = rim * (0.12 + 0.3 * sun);
        gl_FragColor = vec4(linearToSrgb(col), alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'atmosphere';
  mesh.renderOrder = 3;
  return mesh;
}

export interface Globe {
  group: THREE.Group;
  ready: boolean;
  update: (elapsed: number) => void;
}

export async function createGlobe(scene: THREE.Scene): Promise<Globe> {
  const group = new THREE.Group();

  const sky = createSky();
  scene.add(sky);

  const glow = createAtmosphereGlow();
  scene.add(glow);

  const starFields = createStars();
  for (const field of starFields) scene.add(field.group);

  const { mesh: ocean, material: oceanMaterial } = createOcean();
  group.add(ocean);

  const atmosphere = createAtmosphere();
  group.add(atmosphere);

  // 光照：暖色主光 + 冷色侧补光，保留明暗对比但避免暗面死黑。
  const hemi = new THREE.HemisphereLight(0xdff8ff, 0x1c3b32, 0.98);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d2, 1.75);
  sun.position.copy(SUN_DIR).multiplyScalar(10);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0x8fd3ea, 0.55);
  fill.position.set(-6, 1.5, -3);
  scene.add(fill);
  scene.add(new THREE.AmbientLight(0xbfe6ff, 0.12));

  scene.add(group);

  const land = await createLand();
  if (land) group.add(land.group);

  const borders = await createBorders();
  if (borders) group.add(borders);

  const update = (elapsed: number): void => {
    oceanMaterial.uniforms.uTime.value = elapsed;
    for (const field of starFields) {
      field.material.uniforms.uTime.value = elapsed;
    }
    starFields[0].group.rotation.y = elapsed * 0.0025;
    starFields[1].group.rotation.y = elapsed * 0.0016;
    starFields[2].group.rotation.y = elapsed * 0.0016;
  };

  return { group, ready: land !== null, update };
}
