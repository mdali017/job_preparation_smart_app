export interface WindowState {
  count: number;
  resetAt: number;
}

/** Counts per key in fixed windows, in memory, with an upper bound on what it remembers. */
export class WindowCounter {
  private readonly windows = new Map<string, WindowState>();

  constructor(
    private readonly windowMs: number,
    private readonly maxKeys = 20_000
  ) {}

  read(key: string, now = Date.now()): WindowState | null {
    const state = this.windows.get(key);
    return state && now <= state.resetAt ? state : null;
  }

  hit(key: string, now = Date.now()): WindowState {
    const current = this.read(key, now);
    if (current) {
      current.count += 1;
      return current;
    }
    this.windows.delete(key);
    // All windows are equally long, so the first key is also the first to run out.
    if (this.windows.size >= this.maxKeys) {
      const oldest = this.windows.keys().next().value;
      if (oldest !== undefined) this.windows.delete(oldest);
    }
    const fresh = { count: 1, resetAt: now + this.windowMs };
    this.windows.set(key, fresh);
    return fresh;
  }
}
