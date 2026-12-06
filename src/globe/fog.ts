import * as THREE from 'three';
import { FOG } from '../config';
import { assetUrl } from '../data/loader';
import { smoothstep } from '../data/geo';

const LINEAR_TO_SRGB = /* glsl */ `
vec3 linearToSrgb(vec3 c) {
  return mix(1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, 12.92 * c, step(c, vec3(0.0031308)));
}
`;

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D uCloud;
  uniform sampler2D uRegionMask;
  uniform vec3 uSunDir;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uBase;
  uniform float uRegionReveal;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  ${LINEAR_TO_SRGB}

  void main() {
    float drift = uTime * 0.0021;
    vec2 uv1 = vec2(vUv.x + drift, vUv.y);
    vec2 uv2 = vec2(vUv.x * 1.73 - drift * 0.62 + 0.37, vUv.y * 1.61 + 0.11);
    vec2 uv3 = vec2(vUv.x * 3.05 + drift * 0.34 + 0.71, vUv.y * 2.87 - 0.07);

    float base = texture2D(uCloud, uv1).r;
    float detail = texture2D(uCloud, uv2).g;
    float wisp = texture2D(uCloud, uv3).r;

    // 三层不同尺度叠出团块与拉丝；阴影采样让云层有厚度。
    float density = base * 0.62 + wisp * 0.24 + detail * 0.14;
    float cloud = smoothstep(0.36, 0.6, density);
    float filigree = smoothstep(0.3, 0.64, detail);
    float shadow = texture2D(uCloud, uv1 + vec2(0.0065, 0.0042)).r;
    float thickness = clamp((density - shadow * 0.55) * 2.4 + 0.35, 0.0, 1.0);

    // 散雾遮罩必须采样在「视线与地表的交点」，而不是更高的雾壳上；
    // 否则斜视角下散雾区域会相对金色省界产生视差，清到海面上。
    vec3 ro = cameraPosition;
    vec3 rd = normalize(vWorldPos - ro);
    float b = dot(ro, rd);
    float c = dot(ro, ro) - 1.0;
    float disc = b * b - c;
    float regionClear = 0.0;
    if (disc > 0.0) {
      float t = -b - sqrt(disc);
      vec3 hit = ro + rd * t;
      float hitLon = atan(-hit.z, hit.x);
      float hitLat = asin(clamp(hit.y, -1.0, 1.0));
      vec2 maskUv = vec2(
        (hitLon + 3.14159265) / 6.28318531,
        (hitLat + 1.57079633) / 3.14159265
      );
      regionClear = texture2D(uRegionMask, maskUv).r;
    }
    float clearAmount = clamp(regionClear * 0.985 * uRegionReveal, 0.0, 1.0);

    float alpha =
      (uBase + (1.0 - uBase) * cloud) *
      (0.6 + 0.4 * filigree) *
      (1.0 - clearAmount) *
      uOpacity;
    if (alpha < 0.004) discard;

    vec3 n = normalize(vWorldPos);
    float sun = clamp(dot(n, uSunDir) * 0.5 + 0.5, 0.0, 1.0);
    vec3 shade = vec3(0.52, 0.6, 0.68);
    vec3 lit = vec3(1.0, 0.995, 0.98);
    vec3 warm = vec3(1.0, 0.9, 0.76);
    vec3 col = mix(shade, lit, filigree * 0.75 + thickness * 0.25);
    col = mix(col, warm, pow(sun, 2.0) * (1.0 - thickness) * 0.16);
    col *= 0.9 + 0.1 * sun;

    gl_FragColor = vec4(linearToSrgb(col), clamp(alpha, 0.0, 0.97));
  }
`;

export class FogLayer {
  readonly mesh: THREE.Mesh;
  private readonly fallback: THREE.DataTexture;
  private uniforms: {
    uCloud: { value: THREE.Texture | null };
    uRegionMask: { value: THREE.Texture | null };
    uSunDir: { value: THREE.Vector3 };
    uTime: { value: number };
    uOpacity: { value: number };
    uBase: { value: number };
    uRegionReveal: { value: number };
  };
  private enabled = true;
  private targetOpacity = 1;
  private regionRevealStart: number | null = null;
  private regionRevealPending = false;

  constructor(scene: THREE.Scene) {
    const geometry = new THREE.SphereGeometry(FOG.shellRadius, 128, 80);
    this.fallback = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat);
    this.fallback.needsUpdate = true;

    this.uniforms = {
      uCloud: { value: this.fallback },
      uRegionMask: { value: this.fallback },
      uSunDir: { value: new THREE.Vector3(3.4, 2.8, 7.4).normalize() },
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uBase: { value: 0.14 },
      uRegionReveal: { value: 0 },
    };

    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.name = 'fog';
    this.mesh.renderOrder = 2;
    scene.add(this.mesh);

    const loader = new THREE.TextureLoader();
    loader.load(
      assetUrl('data/fog/clouds.png'),
      (texture) => {
        texture.colorSpace = THREE.NoColorSpace;
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.ClampToEdgeWrapping;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = false;
        texture.anisotropy = 4;
        this.uniforms.uCloud.value = texture;
      },
      undefined,
      (err) => console.warn('[fog] 云图加载失败', err),
    );
  }

  get opacity(): number {
    return this.uniforms.uOpacity.value;
  }

  /** 调试 / 首屏直出用：直接设定整体不透明度。 */
  setOpacity(value: number): void {
    this.uniforms.uOpacity.value = THREE.MathUtils.clamp(value, 0, 1);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  /** 用运行时绘制的行政区遮罩替换旧遮罩，并可选播放渐显。 */
  setRegionMask(texture: THREE.Texture | null, animate = false): void {
    const previous = this.uniforms.uRegionMask.value;
    if (previous && previous !== this.fallback) previous.dispose();
    this.uniforms.uRegionMask.value = texture ?? this.fallback;

    if (texture) {
      if (animate) {
        this.regionRevealPending = true;
      } else {
        this.regionRevealStart = null;
        this.regionRevealPending = false;
        this.uniforms.uRegionReveal.value = 1;
      }
    } else {
      this.regionRevealStart = null;
      this.regionRevealPending = false;
      this.uniforms.uRegionReveal.value = 0;
    }
  }

  update(elapsed: number, cameraDistance: number): void {
    this.uniforms.uTime.value = elapsed;

    const now = performance.now();
    if (this.regionRevealPending) {
      this.regionRevealStart = now;
      this.regionRevealPending = false;
    }
    if (this.regionRevealStart !== null) {
      const t = Math.min(1, Math.max(0, (now - this.regionRevealStart) / 1200));
      this.uniforms.uRegionReveal.value = t * t * (3 - 2 * t);
      if (t >= 1) this.regionRevealStart = null;
    }

    // 近景保留明显底雾；拉远到整球时让云团与陆地都透出来。
    const near = smoothstep(1.6, 3.2, cameraDistance);
    this.uniforms.uBase.value = 0.05 + 0.27 * (1 - near);
    this.targetOpacity = this.enabled ? 0.9 + 0.06 * near : 0;
    const current = this.uniforms.uOpacity.value;
    this.uniforms.uOpacity.value = current + (this.targetOpacity - current) * 0.1;
  }
}
