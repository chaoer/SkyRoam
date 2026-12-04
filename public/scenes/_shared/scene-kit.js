/**
 * SkyRoam 场景公共套件（免构建，浏览器直接运行）。
 * 统一渲染器、光照、天空、环绕控制、雾、粒子与宿主通信协议。
 */
import * as THREE from 'three';

export { THREE };

const LINEAR_TO_SRGB = /* glsl */ `
vec3 linearToSrgb(vec3 c) {
  return mix(1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, 12.92 * c, step(c, vec3(0.0031308)));
}
`;

const SKY_VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uBottom;
  uniform vec3 uGlow;
  varying vec3 vDir;
  ${LINEAR_TO_SRGB}
  void main() {
    float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 col = mix(uBottom, uTop, smoothstep(0.25, 1.0, h));
    float glow = pow(clamp(1.0 - abs(vDir.y), 0.0, 1.0), 3.0);
    col += uGlow * glow * 0.5;
    gl_FragColor = vec4(linearToSrgb(col), 1.0);
  }
`;

export function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

export function noise2(x, y, seed = 1) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const h = (a, b) => {
    const n = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = h(xi, yi) * (1 - u) + h(xi + 1, yi) * u;
  const b = h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u;
  return a * (1 - v) + b * v;
}

export function fbm2(x, y, octaves = 4, seed = 1) {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * noise2(x * freq, y * freq, seed + i * 13);
    freq *= 2.03;
    amp *= 0.5;
  }
  return value;
}

class Orbit {
  constructor(camera, dom, options) {
    this.camera = camera;
    this.dom = dom;
    this.target = options.target;
    this.radius = options.radius;
    this.minRadius = options.minRadius;
    this.maxRadius = options.maxRadius;
    this.theta = options.theta;
    this.phi = options.phi;
    this.minPhi = 0.12;
    this.maxPhi = Math.PI * 0.49;
    this.autoRotate = options.autoRotate ?? 0.02;
    this.idle = 0;
    this.pointers = new Map();
    this.lastPinch = 0;
    this.bind();
  }

  bind() {
    const dom = this.dom;
    dom.style.touchAction = 'none';
    dom.addEventListener('pointerdown', (event) => {
      dom.setPointerCapture?.(event.pointerId);
      this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      this.idle = 0;
      if (this.pointers.size === 2) this.lastPinch = this.pinchDistance();
    });
    dom.addEventListener('pointermove', (event) => {
      const point = this.pointers.get(event.pointerId);
      if (!point) return;
      const dx = event.clientX - point.x;
      const dy = event.clientY - point.y;
      point.x = event.clientX;
      point.y = event.clientY;
      this.idle = 0;
      if (this.pointers.size === 1) {
        this.theta -= dx * 0.0048;
        this.phi -= dy * 0.0048;
      } else if (this.pointers.size === 2) {
        const distance = this.pinchDistance();
        if (this.lastPinch > 0 && distance > 0) {
          this.radius = clamp(
            this.radius * (this.lastPinch / distance),
            this.minRadius,
            this.maxRadius,
          );
        }
        this.lastPinch = distance;
      }
    });
    const release = (event) => {
      this.pointers.delete(event.pointerId);
      this.lastPinch = 0;
    };
    dom.addEventListener('pointerup', release);
    dom.addEventListener('pointercancel', release);
    dom.addEventListener('pointerleave', release);
    dom.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        this.radius = clamp(
          this.radius * Math.exp(event.deltaY * 0.001),
          this.minRadius,
          this.maxRadius,
        );
        this.idle = 0;
      },
      { passive: false },
    );
  }

  pinchDistance() {
    const points = [...this.pointers.values()];
    if (points.length < 2) return 0;
    return Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
  }

  update(dt) {
    if (this.pointers.size === 0) {
      this.idle += dt;
      if (this.idle > 3) this.theta += this.autoRotate * dt;
    }
    this.phi = clamp(this.phi, this.minPhi, this.maxPhi);
    const r = this.radius;
    this.camera.position.set(
      this.target.x + r * Math.sin(this.phi) * Math.sin(this.theta),
      this.target.y + r * Math.cos(this.phi),
      this.target.z + r * Math.sin(this.phi) * Math.cos(this.theta),
    );
    this.camera.lookAt(this.target);
  }
}

export function createWorld(options = {}) {
  const {
    skyTop = 0x0a1d2b,
    skyBottom = 0x1d3b45,
    glow = 0x2a5a5a,
    fogColor = 0x0f2027,
    fogNear = 50,
    fogFar = 320,
    cameraPosition = [0, 16, 58],
    target = [0, 4, 0],
    minRadius = 14,
    maxRadius = 140,
    autoRotate = 0.025,
    sunIntensity = 1.8,
    hemiIntensity = 1.05,
    sunColor = 0xffe9c6,
    sunPosition = [-50, 62, 34],
  } = options;

  const container = document.getElementById('scene') ?? document.body;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(fogColor, 1);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(fogColor, fogNear, fogFar);

  const camera = new THREE.PerspectiveCamera(
    46,
    window.innerWidth / window.innerHeight,
    0.1,
    1200,
  );
  const targetVec = new THREE.Vector3(...target);
  const startOffset = new THREE.Vector3(...cameraPosition).sub(targetVec);
  const orbit = new Orbit(camera, renderer.domElement, {
    target: targetVec,
    radius: startOffset.length(),
    minRadius,
    maxRadius,
    theta: Math.atan2(startOffset.x, startOffset.z),
    phi: Math.acos(clamp(startOffset.y / (startOffset.length() || 1), -1, 1)),
    autoRotate,
  });
  orbit.update(0);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(600, 32, 16),
    new THREE.ShaderMaterial({
      uniforms: {
        uTop: { value: new THREE.Color(skyTop) },
        uBottom: { value: new THREE.Color(skyBottom) },
        uGlow: { value: new THREE.Color(glow) },
      },
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
      side: THREE.BackSide,
      depthWrite: false,
    }),
  );
  sky.renderOrder = -10;
  scene.add(sky);

  const hemi = new THREE.HemisphereLight(0xdff3ff, 0x1b2a24, hemiIntensity);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(sunColor, sunIntensity);
  sun.position.set(...sunPosition);
  scene.add(sun);
  scene.add(new THREE.AmbientLight(0xffffff, 0.16));
  const fill = new THREE.DirectionalLight(0x4f93a8, 0.35);
  fill.position.set(40, 20, -60);
  scene.add(fill);

  const callbacks = [];
  let running = false;
  let lastTime = performance.now();
  let elapsedTime = 0;

  function onFrame(callback) {
    callbacks.push(callback);
  }

  function start() {
    if (running) return;
    running = true;
    lastTime = performance.now();
    renderer.setAnimationLoop(() => {
      const now = performance.now();
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05);
      lastTime = now;
      elapsedTime += dt;
      orbit.update(dt);
      for (const callback of callbacks) callback(dt, elapsedTime);
      renderer.render(scene, camera);
    });
  }

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', resize);

  return { renderer, scene, camera, orbit, onFrame, start, THREE };
}

export function addGround(world, options = {}) {
  const { color = 0x22332c, size = 500, y = 0, roughness = 1, metalness = 0 } = options;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshStandardMaterial({ color, roughness, metalness }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  world.scene.add(mesh);
  return mesh;
}

export function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  draw(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

let mistTexture = null;
function getMistTexture() {
  if (mistTexture) return mistTexture;
  mistTexture = canvasTexture(256, 256, (ctx, w, h) => {
    const gradient = ctx.createRadialGradient(w / 2, h / 2, 8, w / 2, h / 2, w / 2);
    gradient.addColorStop(0, 'rgba(255,255,255,0.75)');
    gradient.addColorStop(0.5, 'rgba(255,255,255,0.28)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
  });
  return mistTexture;
}

export function addMist(world, options = {}) {
  const {
    count = 16,
    radius = 100,
    height = 5,
    spread = 10,
    size = 70,
    color = 0xdfeef2,
    opacity = 0.16,
  } = options;
  const texture = getMistTexture();
  const items = [];
  for (let i = 0; i < count; i++) {
    const material = new THREE.SpriteMaterial({
      map: texture,
      color,
      transparent: true,
      opacity: opacity * (0.55 + Math.random() * 0.7),
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(material);
    const angle = Math.random() * Math.PI * 2;
    const distance = radius * (0.35 + Math.random() * 0.65);
    sprite.position.set(
      Math.cos(angle) * distance,
      height + Math.random() * spread,
      Math.sin(angle) * distance,
    );
    const baseScale = size * (0.55 + Math.random() * 0.9);
    sprite.scale.set(baseScale, baseScale * 0.32, 1);
    world.scene.add(sprite);
    items.push({
      sprite,
      baseX: sprite.position.x,
      baseZ: sprite.position.z,
      speed: 0.15 + Math.random() * 0.35,
      phase: Math.random() * Math.PI * 2,
    });
  }
  world.onFrame((_dt, t) => {
    for (const item of items) {
      item.sprite.position.x = item.baseX + Math.sin(t * item.speed + item.phase) * 7;
      item.sprite.position.z = item.baseZ + Math.cos(t * item.speed * 0.8 + item.phase) * 5;
    }
  });
  return items;
}

export function addDust(world, options = {}) {
  const { count = 260, radius = 60, height = 20, color = 0xffe0b0, size = 0.18 } = options;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * radius;
    positions[i * 3 + 1] = Math.random() * height;
    positions[i * 3 + 2] = (Math.random() - 0.5) * radius;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color,
    size,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  world.scene.add(points);
  world.onFrame((_dt, t) => {
    points.rotation.y = t * 0.01;
  });
  return points;
}

/** 与宿主通信：ready / exit，兼容宿主注入的 Esc。 */
export function attachSkyRoam(id) {
  const post = (type) => {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ skyroam: type, id }, '*');
      }
    } catch {
      /* ignore */
    }
  };
  const exit = () => post('exit');
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') exit();
  });
  requestAnimationFrame(() => post('ready'));
  const api = { exit, ready: () => post('ready') };
  window.SkyRoam = api;
  return api;
}
