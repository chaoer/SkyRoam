import { assetUrl } from '../data/loader';
import type { SceneRecord } from '../data/types';

const TYPE_LABEL: Record<string, string> = {
  webgl: '三维场景',
  '3dgs': '3DGS 实景',
  video: '影像',
  html: '交互网页',
};

/** “黑洞环”多景点选择器。 */
export class Picker {
  private readonly root = document.getElementById('picker') as HTMLDivElement;
  private open = false;

  constructor(private handlers: { onSelect: (scene: SceneRecord) => void }) {}

  show(x: number, y: number, scenes: SceneRecord[]): void {
    if (!scenes.length) return;
    this.root.textContent = '';
    this.root.style.setProperty('--px', `${x}px`);
    this.root.style.setProperty('--py', `${y}px`);

    const backdrop = document.createElement('div');
    backdrop.className = 'picker-backdrop';
    backdrop.addEventListener('click', () => this.close());

    const stage = document.createElement('div');
    stage.className = 'picker-scene';

    const lens = document.createElement('div');
    lens.className = 'picker-lens';
    const ring = document.createElement('div');
    ring.className = 'picker-ring';
    const title = document.createElement('div');
    title.className = 'picker-title';
    title.textContent = `${scenes.length} 处云游目的地`;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'picker-close';
    closeBtn.textContent = '×';
    closeBtn.setAttribute('aria-label', '关闭选择器');
    closeBtn.addEventListener('click', () => this.close());

    const hint = document.createElement('div');
    hint.className = 'picker-hint';
    hint.textContent = '选择一处，穿越进入 · Esc 关闭';

    stage.append(lens, ring, title);
    this.root.append(backdrop, stage, closeBtn, hint);

    const items = scenes.slice(0, 8);
    const radius = window.innerWidth < 760 ? 138 : 162;
    const step = 360 / items.length;
    const start = -90;

    items.forEach((scene, index) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'picker-card';
      card.style.setProperty('--a', `${start + step * index}deg`);
      card.style.setProperty('--r', `${radius}px`);
      card.style.animationDelay = `${index * 45}ms`;

      if (scene.thumbPath) {
        const img = document.createElement('img');
        img.src = assetUrl(scene.thumbPath);
        img.alt = '';
        img.loading = 'lazy';
        img.addEventListener('error', () => img.remove());
        card.appendChild(img);
      }

      const body = document.createElement('span');
      body.className = 'pc-body';
      const titleEl = document.createElement('span');
      titleEl.className = 'pc-title';
      titleEl.textContent = scene.name.zh;
      const meta = document.createElement('span');
      meta.className = 'pc-meta';
      meta.textContent = `${TYPE_LABEL[scene.type] ?? '场景'} · ${scene.adminNames.zh[2] ?? ''}`;
      const enter = document.createElement('span');
      enter.className = 'pc-enter';
      enter.textContent = '穿越进入 →';
      body.append(titleEl, meta, enter);
      card.appendChild(body);

      card.addEventListener('click', () => {
        this.close();
        this.handlers.onSelect(scene);
      });
      stage.appendChild(card);
    });

    this.root.classList.remove('hidden');
    this.open = true;
    document.addEventListener('keydown', this.onKeyDown);
    // 让第一张卡片获得焦点，方便键盘操作
    const first = this.root.querySelector<HTMLButtonElement>('.picker-card');
    first?.focus({ preventScroll: true });
  }

  close(): void {
    if (!this.open) return;
    this.open = false;
    this.root.classList.add('hidden');
    this.root.textContent = '';
    document.removeEventListener('keydown', this.onKeyDown);
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') this.close();
  };
}
