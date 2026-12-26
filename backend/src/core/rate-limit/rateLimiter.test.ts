import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { createRateLimiter } from './rateLimiter.js';
import { WindowCounter } from './windowCounter.js';

const request = (userId?: string) =>
  ({ headers: {}, ip: '10.0.0.1', socket: {}, ...(userId ? { authUser: { id: userId } } : {}) }) as unknown as Request;

describe('createRateLimiter', () => {
  it('counts each person apart, even behind one proxy address', () => {
    const limit = createRateLimiter({ maxRequests: 2, windowSeconds: 60 });
    const call = (userId?: string) => {
      const next = vi.fn();
      limit(request(userId), { setHeader: vi.fn() } as unknown as Response, next);
      return next.mock.calls[0]?.[0]?.statusCode ?? 200;
    };
    expect([call('a'), call('a'), call('a')]).toEqual([200, 200, 429]);
    expect(call('b')).toBe(200);
    expect([call(), call(), call()]).toEqual([200, 200, 429]);
  });
});

describe('WindowCounter', () => {
  it('starts again after the window and forgets the oldest key when it is full', () => {
    const counter = new WindowCounter(1000, 2);
    counter.hit('a', 0);
    expect(counter.hit('a', 500).count).toBe(2);
    expect(counter.hit('a', 1001).count).toBe(1);
    counter.hit('b', 1002);
    counter.hit('c', 1003);
    expect(counter.read('a', 1004)).toBeNull();
    expect(counter.read('c', 1004)?.count).toBe(1);
  });
});
