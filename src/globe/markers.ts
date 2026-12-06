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

interface PendingMarker {
  key: string;
  kind: 'cluster' | 'point';
  x: number;
  y: number;
  alpha: number;
  count: string;
  label: string;
  visited: boolean;
  thumbUrl: string | null;
  handler: () => void;
  dotRadius: number;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const LEVEL_ORDER: Record<string, number> = {
  continent: 0,
  country: 1,
  province: 2,
  city: 3,
};

function overlaps(a: Rect, b: Rect, pad: number): boolean {
  return (
    a.x < b.x + b.w + pad &&
    a.x + a.w + pad > b.x &&
    a.y < b.y + b.h + pad &&
    a.y + a.h + pad > b.y
  );
}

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
    const pending: PendingMarker[] = [];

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
        const visited = node.sceneIds.every((id) => this.isVisited(id));
        const firstScene = this.sceneById.get(node.sceneIds[0]);
        pending.push({
          key,
          kind: 'cluster',
          x: p.x,
          y: p.y,
          alpha,
          count: node.sceneCount > 1 ? String(node.sceneCount) : '',
          label: node.name.zh,
          visited,
          thumbUrl: firstScene?.thumbPath ? assetUrl(firstScene.thumbPath) : null,
          handler: () => this.handlers.onRegion(node),
          dotRadius: 26,
        });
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
        const visited = scenes.some((s) => this.isVisited(s.id));
        pending.push({
          key,
          kind: multi ? 'cluster' : 'point',
          x: anchor.x,
          y: anchor.y,
          alpha,
          count: multi ? String(scenes.length) : '',
          label: multi ? `${scenes.length} 个景点` : scenes[0].name.zh,
          visited,
          thumbUrl: scenes[0].thumbPath ? assetUrl(scenes[0].thumbPath) : null,
          handler: () => {
            if (multi) this.handlers.onGroup(anchor.x, anchor.y, scenes);
            else this.handlers.onScene(scenes[0]);
          },
          dotRadius: multi ? 26 : 12,
        });
      }
    }

    for (const item of pending) {
      const marker = this.ensure(item.key, item.kind);
      marker.handler = item.handler;
      marker.el.onclick = () => marker.handler();
      this.place(
        marker,
        item.x,
        item.y,
        item.alpha,
        item.count,
        item.label,
        item.visited,
        item.thumbUrl,
      );
    }
    this.placeLabels(pending);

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

  /**
   * 简单标签避让：下方 → 上方 → 右侧 → 左侧，全被占用则暂时收起，
   * 悬停/聚焦时再显示。避免省层级在华东挤成一团。
   */
  private placeLabels(pending: PendingMarker[]): void {
    const labelHeight = 22;
    const pad = 6;
    const dotRects = pending.map((item) => ({
      x: item.x - item.dotRadius,
      y: item.y - item.dotRadius,
      w: item.dotRadius * 2,
      h: item.dotRadius * 2,
    }));
    const usedRects: Rect[] = [];

    for (let index = 0; index < pending.length; index += 1) {
      const item = pending[index];
      const marker = this.elements.get(item.key);
      if (!marker) continue;
      const width = Math.min(230, item.label.length * 13.5 + 24);
      const offset = item.kind === 'cluster' ? 32 : 20;
      const candidates: { cls: string; rect: Rect }[] = [
        {
          cls: '',
          rect: { x: item.x - width / 2, y: item.y + offset, w: width, h: labelHeight },
        },
      ];
      if (item.kind === 'cluster') {
        candidates.push({
          cls: 'label-top',
          rect: { x: item.x - width / 2, y: item.y - offset - labelHeight, w: width, h: labelHeight },
        });
      }
      candidates.push(
        {
          cls: 'label-right',
          rect: {
            x: item.x + item.dotRadius + 10,
            y: item.y - labelHeight / 2,
            w: width,
            h: labelHeight,
          },
        },
        {
          cls: 'label-left',
          rect: {
            x: item.x - item.dotRadius - 10 - width,
            y: item.y - labelHeight / 2,
            w: width,
            h: labelHeight,
          },
        },
      );

      marker.el.classList.remove('label-top', 'label-right', 'label-left', 'label-hide');
      let chosen: { cls: string; rect: Rect } | null = null;
      for (const candidate of candidates) {
        const hitsDot = dotRects.some((rect, dotIndex) => dotIndex !== index && overlaps(candidate.rect, rect, pad));
        const hitsLabel = usedRects.some((rect) => overlaps(candidate.rect, rect, pad));
        if (!hitsDot && !hitsLabel) {
          chosen = candidate;
          break;
        }
      }
      if (!chosen) {
        marker.el.classList.add('label-hide');
        continue;
      }
      if (chosen.cls) marker.el.classList.add(chosen.cls);
      usedRects.push(chosen.rect);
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
