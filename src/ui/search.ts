import type { SearchHit, SearchIndex } from '../data/search';

export interface SearchHandlers {
  onScene: (hit: SearchHit) => void;
  onRegion: (hit: SearchHit) => void;
  onCountry: (hit: SearchHit) => void;
}

export class SearchUI {
  private readonly input = document.getElementById('search') as HTMLInputElement;
  private readonly results = document.getElementById('results') as HTMLDivElement;
  private readonly wrap: HTMLElement;
  private hits: SearchHit[] = [];
  private active = -1;

  constructor(
    private index: SearchIndex,
    private handlers: SearchHandlers,
  ) {
    this.wrap = this.input.closest('.search-wrap') as HTMLElement;
    this.input.addEventListener('input', () => this.refresh());
    this.input.addEventListener('focus', () => {
      if (this.input.value.trim()) this.refresh();
    });
    this.input.addEventListener('keydown', (event) => this.onKeyDown(event));
    document.addEventListener('keydown', this.onGlobalKeyDown);
    document.addEventListener('pointerdown', (event) => {
      if (!this.wrap.contains(event.target as Node)) this.close();
    });
  }

  /** `/` 或 ⌘/Ctrl+K 快速聚焦搜索；有门户/选择器/目录打开时不抢占按键。 */
  private onGlobalKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented) return;
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }
    const isSlash = event.key === '/';
    const isCommandK = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
    if (!isSlash && !isCommandK) return;
    for (const id of ['portal', 'picker', 'destinations']) {
      const overlay = document.getElementById(id);
      if (overlay && !overlay.classList.contains('hidden')) return;
    }
    event.preventDefault();
    this.input.focus({ preventScroll: true });
    this.input.select();
  };

  private refresh(): void {
    const query = this.input.value.trim();
    if (!query) {
      this.close();
      return;
    }
    this.hits = this.index.search(query, 12);
    this.active = this.hits.length ? 0 : -1;
    this.render();
  }

  private render(): void {
    this.results.textContent = '';
    if (!this.hits.length) {
      const empty = document.createElement('div');
      empty.className = 'result-empty';
      empty.innerHTML =
        '没有找到结果。<br/>试试景点名、城市或拼音，如“长城”“北京”“bj”。';
      this.results.appendChild(empty);
    } else {
      this.hits.forEach((hit, index) => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = `result-item${index === this.active ? ' active' : ''}`;
        item.setAttribute('role', 'option');
        const kind = document.createElement('span');
        kind.className = `result-kind${hit.kind === 'scene' ? ' scene' : ''}`;
        kind.textContent = hit.kind === 'scene' ? '景点' : '区域';
        const text = document.createElement('span');
        text.className = 'result-text';
        const title = document.createElement('span');
        title.className = 'result-title';
        title.textContent = hit.title;
        const sub = document.createElement('span');
        sub.className = 'result-sub';
        sub.textContent = hit.subtitle;
        text.append(title, sub);
        item.append(kind, text);
        item.addEventListener('click', () => this.select(hit));
        item.addEventListener('mouseenter', () => {
          this.active = index;
          this.updateActive();
        });
        this.results.appendChild(item);
      });
    }
    this.results.classList.remove('hidden');
  }

  private updateActive(): void {
    [...this.results.querySelectorAll('.result-item')].forEach((el, index) => {
      el.classList.toggle('active', index === this.active);
    });
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (this.results.classList.contains('hidden')) {
      if (event.key === 'ArrowDown') this.refresh();
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!this.hits.length) return;
      this.active = (this.active + 1) % this.hits.length;
      this.updateActive();
      this.scrollActiveIntoView();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!this.hits.length) return;
      this.active = (this.active - 1 + this.hits.length) % this.hits.length;
      this.updateActive();
      this.scrollActiveIntoView();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const hit = this.hits[this.active] ?? this.hits[0];
      if (hit) this.select(hit);
    } else if (event.key === 'Escape') {
      this.close();
      this.input.blur();
    }
  }

  private scrollActiveIntoView(): void {
    const item = this.results.querySelectorAll('.result-item')[this.active];
    item?.scrollIntoView({ block: 'nearest' });
  }

  private select(hit: SearchHit): void {
    this.close();
    this.input.blur();
    if (hit.kind === 'scene' && hit.scene) this.handlers.onScene(hit);
    else if (hit.hasScenes) this.handlers.onRegion(hit);
    else this.handlers.onCountry(hit);
  }

  close(): void {
    this.results.classList.add('hidden');
    this.hits = [];
    this.active = -1;
  }
}
