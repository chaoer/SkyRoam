// 水面：镜像反射 + 微波扰动
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

const WaterShader = {
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    time: { value: 0 },
  },
  vertexShader: /* glsl */`
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform float time;
    varying vec4 vUv;
    void main() {
      vec2 p = vUv.xy / vUv.w;
      float r1 = sin(p.x * 190.0 + time * 0.55) * sin(p.y * 150.0 - time * 0.42);
      float r2 = sin(p.x * 61.0 - time * 0.33 + p.y * 43.0);
      float r3 = sin(p.y * 260.0 + time * 0.71);
      vec2 d = vec2(r1 * 0.6 + r2 * 0.4, r1 * 0.35 - r2 * 0.55 + r3 * 0.15) * 0.0013;
      vec4 uv = vUv;
      uv.xy += d * vUv.w;
      vec4 base = texture2DProj(tDiffuse, uv);
      float lum = dot(base.rgb, vec3(0.299, 0.587, 0.114));
      vec3 c = mix(base.rgb * 0.84, base.rgb, smoothstep(0.04, 0.62, lum));
      c = mix(c, color, 0.3);
      c += vec3(0.012, 0.018, 0.016) * smoothstep(0.55, 1.0, lum);
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

export class Pond {
  constructor(scene, { x0, x1, z0, z1, y }, renderer) {
    const w = x1 - x0, d = z1 - z0;
    const geo = new THREE.PlaneGeometry(w, d);
    this.mesh = new Reflector(geo, {
      clipBias: 0.004,
      textureWidth: Math.max(512, Math.floor(window.innerWidth * 0.5)),
      textureHeight: Math.max(512, Math.floor(window.innerHeight * 0.5)),
      color: 0x6f8078,
      shader: WaterShader,
    });
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    this.mesh.material.uniforms.time = { value: 0 };
    scene.add(this.mesh);
    this.mat = this.mesh.material;
  }
  update(t) {
    this.mat.uniforms.time.value = t;
  }
  resize(w, h) {
    this.mesh.getRenderTarget().setSize(Math.max(512, Math.floor(w * 0.5)), Math.max(512, Math.floor(h * 0.5)));
  }
}
