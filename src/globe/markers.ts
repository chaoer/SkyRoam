import * as THREE from 'three';
import { horizonDot, latLonToVector3, smoothstep } from '../data/geo';
import { assetUrl } from '../data/loader';
import { levelIndexForDistance, mergeScreenPoints } from '../data/lod';
import type { RegionNode, SceneManifest, SceneRecord } from '../data/types';

export interface MarkerHandlers {
  onScene: (scene: SceneRecord) => void;
  onRegion: (node: RegionNode) => void;
  onGroup: (x: number, y: number, scenes: SceneRecord[]) => void;
}

interface MarkerEl {
  el: HTMLButtonElement;
  count: HTMLElement;
  label: HTMLElement;
  thumb: HTMLImageElement | null;
  handler: () => void;
  lastSeen: number;
}

interface Projected {
  x: number;
  y: number;
  visible: boolean;
}

interface ScenePoint {
  id: string;
  x: number;
  y: number;
  alpha: number;
  scene: SceneRecord;
}

const LEVEL_ORDER: Record<string, number> = {
  continent: 0,
  country: 1,
  province: 2,
  city: 3,
};

export class MarkerLayer {
  private levels: RegionNode[][] = [[], [], [], []];
  private elements = new Map<string, MarkerEl>();
  private scenes: SceneRecord[] = [];
  private sceneById = new Map<string, SceneRecord>();
  private lastUpdate = 0;
  private frame = 0;
  private enabled = true;

  constructor(
    private container: HTMLElement,
    manifest: SceneManifest,
    private handlers: MarkerHandlers,
    private isVisited: (id: string) => boolean,
  ) {
    this.scenes = manifest.scenes;
    for (const scene of manifest.scenes) this.sceneById.set(scene.id, scene);
    this.flatten(manifest.facets.tree, 0);
  }

  private flatten(nodes: RegionNode[], depth: number): void {
    for (const node of nodes) {
      const level = LEVEL_ORDER[node.level] ?? depth;
      if (node.sceneCount > 0 && level < 4) this.levels[level].push(node);
      this.flatten(node.children, depth + 1);
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.container.style.opacity = enabled ? '1' : '0';
  }

  update(camera: THREE.PerspectiveCamera, now: number): void {
    if (!this.enabled) return;
    if (now - this.lastUpdate < 90) return;
    this.lastUpdate = now;
    this.frame += 1;

    const width = window.innerWidth;
    const height = window.innerHeight;
    const distance = camera.position.length();
    const level = levelIndexForDistance(distance);
    const camDir = camera.position.clone().normalize();
    const horizon = horizonDot(distance);
    const used = new Set<string>();

    if (level < 4) {
      for (const node of this.levels[level]) {
        const key = `r:${node.id}:${node.level}`;
        const pos = latLonToVector3(node.centroid.lat, node.centroid.lon, 1.003);
        const dot = pos.clone().normalize().dot(camDir);
        const alpha = smoothstep(horizon, horizon + 0.08, dot);
        if (alpha <= 0.02) continue;
        const p = this.project(camera, pos, width, height);
        if (!p.visible) continue;
        used.add(key);
        const marker = this.ensure(key, 'cluster');
        const visited = node.sceneIds.every((id) => this.isVisited(id));
        const firstScene = this.sceneById.get(node.sceneIds[0]);
        const thumbUrl =
          firstScene?.thumbPath ? assetUrl(firstScene.thumbPath) : null;
        marker.handler = () => this.handlers.onRegion(node);
        marker.el.onclick = () => marker.handler();
        this.place(
          marker,
          p.x,
          p.y,
          alpha,
          node.sceneCount > 1 ? String(node.sceneCount) : '',
          node.name.zh,
          visited,
          thumbUrl,
        );
      }
    } else {
      const points: ScenePoint[] = [];
      for (const scene of this.scenes) {
        const pos = latLonToVector3(scene.coords.lat, scene.coords.lon, 1.003);
        const dot = pos.clone().normalize().dot(camDir);
        const alpha = smoothstep(horizon, horizon + 0.06, dot);
        if (alpha <= 0.02) continue;
        const p = this.project(camera, pos, width, height);
        if (!p.visible) continue;
        points.push({ id: scene.id, x: p.x, y: p.y, alpha, scene });
      }

      const radius = width < 760 ? 38 : 46;
      const groups = mergeScreenPoints(points, radius);
      for (const group of groups) {
        const scenes = group.map((p) => p.scene);
        const ids = group.map((p) => p.id);
        const key = `p:${ids.join('|')}`;
        used.add(key);
        const anchor = group[0];
        const alpha = Math.max(...group.map((p) => p.alpha));
        const multi = scenes.length > 1;
        const marker = this.ensure(key, multi ? 'cluster' : 'point');
        marker.handler = () => {
          if (multi) this.handlers.onGroup(anchor.x, anchor.y, scenes);
          else this.handlers.onScene(scenes[0]);
        };
        marker.el.onclick = () => marker.handler();
        const visited = scenes.some((s) => this.isVisited(s.id));
        const thumbUrl =
          scenes[0].thumbPath ? assetUrl(scenes[0].thumbPath) : null;
        this.place(
          marker,
          anchor.x,
          anchor.y,
          alpha,
          multi ? String(scenes.length) : '',
          multi ? `${scenes.length} 个景点` : scenes[0].name.zh,
          visited,
          thumbUrl,
        );
      }
    }

    for (const [key, marker] of this.elements) {
      if (used.has(key)) {
        marker.lastSeen = this.frame;
        continue;
      }
      marker.el.classList.add('hidden');
      if (this.frame - marker.lastSeen > 8) {
        marker.el.remove();
        this.elements.delete(key);
      }
    }
  }

  private ensure(key: string, kind: 'cluster' | 'point'): MarkerEl {
    const existing = this.elements.get(key);
    if (existing) return existing;

    const el = document.createElement('button');
    el.type = 'button';
    el.className = `marker ${kind}`;
    const dot = document.createElement('span');
    dot.className = 'mk-dot';
    const count = document.createElement('em');
    dot.appendChild(count);
    const label = document.createElement('span');
    label.className = 'mk-label';

    let thumb: HTMLImageElement | null = null;
    if (kind === 'point') {
      thumb = document.createElement('img');
      thumb.className = 'mk-thumb';
      thumb.alt = '';
      thumb.decoding = 'async';
      thumb.loading = 'lazy';
      thumb.hidden = true;
      el.appendChild(thumb);
    } else {
      thumb = document.createElement('img');
      thumb.className = 'mk-cluster-img';
      thumb.alt = '';
      thumb.decoding = 'async';
      thumb.loading = 'lazy';
      thumb.hidden = true;
      dot.appendChild(thumb);
    }
    el.append(dot, label);
    el.addEventListener('click', (event) => {
      event.stopPropagation();
      this.elements.get(key)?.handler();
    });
    el.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        this.elements.get(key)?.handler();
      }
    });

    this.container.appendChild(el);
    const marker: MarkerEl = {
      el,
      count,
      label,
      thumb,
      handler: () => {},
      lastSeen: this.frame,
    };
    this.elements.set(key, marker);
    return marker;
  }

  private place(
    marker: MarkerEl,
    x: number,
    y: number,
    alpha: number,
    count: string,
    label: string,
    visited: boolean,
    thumbUrl: string | null = null,
  ): void {
    marker.el.classList.remove('hidden');
    marker.el.style.setProperty('--x', `${x.toFixed(1)}px`);
    marker.el.style.setProperty('--y', `${y.toFixed(1)}px`);
    marker.el.style.setProperty('--o', alpha.toFixed(3));
    marker.count.textContent = count;
    marker.label.textContent = label;
    marker.el.setAttribute(
      'aria-label',
      count ? `${label}，${count} 个景点` : label,
    );
    marker.el.classList.toggle('visited', visited);
    if (marker.thumb) {
      if (thumbUrl) {
        if (marker.thumb.getAttribute('src') !== thumbUrl) marker.thumb.src = thumbUrl;
        marker.thumb.hidden = false;
      } else {
        marker.thumb.hidden = true;
      }
    }
  }

  private project(
    camera: THREE.PerspectiveCamera,
    pos: THREE.Vector3,
    width: number,
    height: number,
  ): Projected {
    const ndc = pos.clone().project(camera);
    const visible =
      ndc.z > -1 &&
      ndc.z < 1 &&
      ndc.x > -1.1 &&
      ndc.x < 1.1 &&
      ndc.y > -1.1 &&
      ndc.y < 1.1;
    return {
      x: (ndc.x * 0.5 + 0.5) * width,
      y: (-ndc.y * 0.5 + 0.5) * height,
      visible,
    };
  }
}
