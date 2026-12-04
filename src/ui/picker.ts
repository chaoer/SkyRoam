import { assetUrl } from '../data/loader';
import type { SceneRecord } from '../data/types';

const TYPE_LABEL: Record<string, string> = {
  webgl: '三维场景',
  '3dgs': '3DGS 实景',
  video: '影像',
  html: '交互网页',
};

/** “黑洞环”多景点选择器：每张缩略图下方一枚黑洞环，点击坠入。 */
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

    const origin = document.createElement('div');
    origin.className = 'picker-origin';
    origin.setAttribute('aria-hidden', 'true');

    const stage = document.createElement('div');
    stage.className = 'picker-scene';

    const title = document.createElement('div');
    title.className = 'picker-title';
    title.textContent = `${scenes.length} 个相近景点`;

    const cards = document.createElement('div');
    cards.className = 'picker-cards';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'picker-close';
    closeBtn.textContent = '×';
    closeBtn.setAttribute('aria-label', '关闭选择器');
    closeBtn.addEventListener('click', () => this.close());

    const hint = document.createElement('div');
    hint.className = 'picker-hint';
    hint.textContent = '点击缩略图坠入黑洞 · Esc 关闭';

    stage.append(title, cards);
    this.root.append(backdrop, origin, stage, closeBtn, hint);

    const items = scenes.slice(0, 8);

    items.forEach((scene, index) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'picker-card';
      card.style.animationDelay = `${index * 55}ms`;

      if (scene.thumbPath) {
        const img = document.createElement('img');
        img.src = assetUrl(scene.thumbPath);
        img.alt = '';
        img.loading = 'lazy';
        img.addEventListener('error', () => img.remove());
        card.appendChild(img);
      }

      const hole = document.createElement('span');
      hole.className = 'pc-hole';
      hole.setAttribute('aria-hidden', 'true');
      card.appendChild(hole);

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
      enter.textContent = '坠入此处 →';
      body.append(titleEl, meta, enter);
      card.appendChild(body);

      card.addEventListener('click', () => {
        this.close();
        this.handlers.onSelect(scene);
      });
      cards.appendChild(card);
    });

    this.root.classList.remove('hidden');
    this.open = true;
    document.addEventListener('keydown', this.onKeyDown);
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
