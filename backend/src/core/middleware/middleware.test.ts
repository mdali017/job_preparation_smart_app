import type { Request, Response } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { errorHandler } from './errorHandler.js';
import { requireAuth } from './authGuard.js';

const getUser = vi.fn();
vi.mock('../database/supabaseClient.js', () => ({
  createUserSupabaseClient: () => ({
    auth: { getUser },
    from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { role: 'learner' }, error: null }) }) }) }),
  }),
}));

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const token = (id: string, exp = Date.now() / 1000 + 600) => `h.${encode({ sub: id, exp })}.s`;
async function call(value: string | null, ip: string) {
  const req = { headers: value ? { authorization: `Bearer ${value}` } : {}, ip, socket: {} } as unknown as Request;
  const next = vi.fn();
  await requireAuth(req, {} as Response, next);
  return { status: next.mock.calls[0]?.[0]?.statusCode ?? 200, user: req.authUser };
}

beforeEach(() => {
  getUser.mockReset();
  getUser.mockImplementation(async (value: string) => {
    const { sub } = JSON.parse(Buffer.from(value.split('.')[1]!, 'base64url').toString());
    return sub === 'bad'
      ? { data: { user: null }, error: { status: 403 } }
      : { data: { user: { id: sub, email: null } }, error: null };
  });
});

describe('requireAuth', () => {
  it('turns made-up and expired tokens away without asking Supabase', async () => {
    expect((await call('nonsense', '1.1.1.1')).status).toBe(401);
    expect((await call(token('u', 1), '1.1.1.1')).status).toBe(401);
    expect((await call(null, '1.1.1.1')).status).toBe(401);
    expect(getUser).not.toHaveBeenCalled();
  });

  it('asks once for a good token and remembers it for a moment', async () => {
    const good = token('remembered');
    expect((await call(good, '2.2.2.2')).user?.id).toBe('remembered');
    expect((await call(good, '2.2.2.2')).status).toBe(200);
    expect(getUser).toHaveBeenCalledTimes(1);
  });

  it('stops a flood of different forged tokens but not people already signed in', async () => {
    const good = token('learner');
    await call(good, '3.3.3.3');
    const results: number[] = [];
    for (let i = 0; i < 150; i += 1) results.push((await call(`${token('bad')}${i}`, '3.3.3.3')).status);
    expect(results.filter((s) => s === 401)).toHaveLength(100);
    expect(results.slice(100).every((s) => s === 429)).toBe(true);
    expect((await call(good, '3.3.3.3')).status).toBe(200);
    expect((await call(token('other'), '4.4.4.4')).status).toBe(200);
  });

  it('does not blame the learner when Supabase is down', async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: { status: 0 } });
    expect((await call(token('unlucky'), '5.5.5.5')).status).toBe(503);
  });
});

describe('errorHandler', () => {
  it('answers a broken or too large body with its own status and logs no error', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    for (const status of [400, 413]) {
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
      errorHandler(Object.assign(new Error('x'), { status }), {} as Request, res as unknown as Response, vi.fn());
      expect(res.status).toHaveBeenCalledWith(status);
    }
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });
});
