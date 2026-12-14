import { env } from '../config/env.js';

export interface CacheStore {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSeconds: number): Promise<void>;
  del(key: string): Promise<void>;
}

interface MemoryEntry {
  value: string;
  expiresAt: number;
}

class InMemoryCacheStore implements CacheStore {
  private readonly store = new Map<string, MemoryEntry>();

  async get<T>(key: string): Promise<T | null> {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return JSON.parse(entry.value) as T;
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    this.store.set(key, {
      value: JSON.stringify(value),
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }

  async del(key: string): Promise<void> {
    this.store.delete(key);
  }
}

class UpstashRestCacheStore implements CacheStore {
  constructor(
    private readonly baseUrl: string,
    private readonly token: string
  ) {}

  private async command<T>(args: (string | number)[]): Promise<T | null> {
    const res = await fetch(this.baseUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(args),
    });

    if (!res.ok) return null;
    const data = (await res.json()) as { result?: T };
    return data.result ?? null;
  }

  async get<T>(key: string): Promise<T | null> {
    const raw = await this.command<string>(['GET', key]);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    await this.command(['SET', key, JSON.stringify(value), 'EX', ttlSeconds]);
  }

  async del(key: string): Promise<void> {
    await this.command(['DEL', key]);
  }
}

export const cacheStore: CacheStore =
  env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
    ? new UpstashRestCacheStore(env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN)
    : new InMemoryCacheStore();
