import type { RegionNode } from '../data/types';

export interface CrumbItem {
  label: string;
  node?: RegionNode;
}

export interface HudHandlers {
  onReset: () => void;
  onCrumb: (node: RegionNode) => void;
}

export class Hud {
  private readonly progressEl = document.getElementById('progress') as HTMLElement;
  private readonly breadcrumbEl = document.getElementById('breadcrumb') as HTMLElement;

  constructor(private handlers: HudHandlers) {
    document.getElementById('reset')?.addEventListener('click', () => this.handlers.onReset());
  }

  setProgress(visited: number, total: number): void {
    this.progressEl.innerHTML = `已云游 <b>${visited}</b> / <b>${total}</b>`;
  }

  setBreadcrumb(items: CrumbItem[]): void {
    this.breadcrumbEl.textContent = '';
    items.forEach((item, index) => {
      if (index > 0) {
        const sep = document.createElement('span');
        sep.className = 'sep';
        sep.textContent = '›';
        this.breadcrumbEl.appendChild(sep);
      }
      if (item.node) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = item.label;
        button.addEventListener('click', () => {
          if (item.node) this.handlers.onCrumb(item.node);
        });
        this.breadcrumbEl.appendChild(button);
      } else {
        const span = document.createElement('span');
        span.textContent = item.label;
        this.breadcrumbEl.appendChild(span);
      }
    });
  }
}
