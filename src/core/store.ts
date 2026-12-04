const STORAGE_KEY = 'skyroam:v1:visited';

type Listener = () => void;

interface PersistedState {
  version: 1;
  visited: string[];
}

/** 已云游景点；localStorage 不可用时退化为内存态。 */
export class VisitStore {
  private visited = new Set<string>();
  private listeners = new Set<Listener>();
  private memoryOnly = false;

  constructor(key = STORAGE_KEY) {
    this.key = key;
    this.load();
  }

  private key: string;

  private load(): void {
    try {
      const raw = localStorage.getItem(this.key);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<PersistedState> | string[];
      if (Array.isArray(parsed)) {
        parsed.forEach((id) => typeof id === 'string' && this.visited.add(id));
      } else if (parsed && Array.isArray(parsed.visited)) {
        parsed.visited.forEach((id) => typeof id === 'string' && this.visited.add(id));
      }
    } catch {
      this.memoryOnly = true;
    }
  }

  private persist(): void {
    if (this.memoryOnly) return;
    try {
      const state: PersistedState = { version: 1, visited: [...this.visited] };
      localStorage.setItem(this.key, JSON.stringify(state));
    } catch {
      this.memoryOnly = true;
    }
  }

  has(id: string): boolean {
    return this.visited.has(id);
  }

  mark(id: string): void {
    if (this.visited.has(id)) return;
    this.visited.add(id);
    this.persist();
    this.emit();
  }

  reset(): void {
    this.visited.clear();
    this.persist();
    this.emit();
  }

  all(): string[] {
    return [...this.visited];
  }

  get size(): number {
    return this.visited.size;
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }
}
