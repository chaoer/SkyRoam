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
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D uMask;
  uniform sampler2D uCloud;
  uniform sampler2D uRegionMask;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uReveal;
  uniform float uRegionReveal;
  varying vec2 vUv;
  ${LINEAR_TO_SRGB}

  void main() {
    float drift = uTime * 0.0024;
    vec2 uv1 = vec2(vUv.x + drift, vUv.y);
    vec2 uv2 = vec2(vUv.x - drift * 0.68 + 0.37, vUv.y * 0.94 + 0.03);

    float cloudA = texture2D(uCloud, uv1).r;
    float cloudB = texture2D(uCloud, uv2).r;
    float detailSample = texture2D(uCloud, uv2).g;

    float density = cloudA * 0.66 + cloudB * 0.34;
    float cloud = smoothstep(0.22, 0.58, density);
    float detail = smoothstep(0.28, 0.68, detailSample);

    float discovered = texture2D(uMask, vUv).r * uReveal;
    float regionClear = texture2D(uRegionMask, vUv).r;

    float clearAmount = clamp(
      discovered * 0.9 + regionClear * 0.97 * uRegionReveal,
      0.0,
      0.99
    );
    float alpha =
      (0.62 + 0.26 * cloud) *
      (0.78 + 0.22 * detail) *
      (1.0 - clearAmount) *
      uOpacity;
    if (alpha < 0.004) discard;

    vec3 col = mix(vec3(0.64, 0.72, 0.79), vec3(0.95, 0.98, 1.0), detail);
    gl_FragColor = vec4(linearToSrgb(col), alpha);
  }
`;

export class FogLayer {
  readonly mesh: THREE.Mesh;
  private readonly fallback: THREE.DataTexture;
  private uniforms: {
    uMask: { value: THREE.Texture | null };
    uCloud: { value: THREE.Texture | null };
    uRegionMask: { value: THREE.Texture | null };
    uTime: { value: number };
    uOpacity: { value: number };
    uReveal: { value: number };
    uRegionReveal: { value: number };
  };
  private enabled = true;
  private targetOpacity = 1;
  private regionRevealStart: number | null = null;
  private regionRevealPending = false;

  constructor(scene: THREE.Scene) {
    const geometry = new THREE.SphereGeometry(FOG.shellRadius, 96, 64);
    this.fallback = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat);
    this.fallback.needsUpdate = true;

    this.uniforms = {
      uMask: { value: this.fallback },
      uCloud: { value: this.fallback },
      uRegionMask: { value: this.fallback },
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uReveal: { value: 0 },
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
      assetUrl('data/fog/discovered-mask.png'),
      (texture) => {
        texture.colorSpace = THREE.NoColorSpace;
        texture.wrapS = THREE.ClampToEdgeWrapping;
        texture.wrapT = THREE.ClampToEdgeWrapping;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = false;
        texture.anisotropy = 4;
        this.uniforms.uMask.value = texture;
      },
      undefined,
      (err) => console.warn('[fog] 遮罩纹理加载失败', err),
    );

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

  setReveal(value: number): void {
    this.uniforms.uReveal.value = THREE.MathUtils.clamp(value, 0, 1);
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

    this.targetOpacity = this.enabled
      ? 0.82 + 0.18 * smoothstep(1.15, 1.35, cameraDistance)
      : 0;
    const current = this.uniforms.uOpacity.value;
    this.uniforms.uOpacity.value = current + (this.targetOpacity - current) * 0.12;
  }
}
