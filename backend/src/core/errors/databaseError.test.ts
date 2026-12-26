import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { databaseError } from './databaseError.js';

describe('databaseError', () => {
  beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => undefined));
  afterEach(() => vi.restoreAllMocks());

  it('keeps the wording of the database out of the answer and in the log', () => {
    const error = databaseError({ code: 'XX000', message: 'relation "secret_table" is broken' }, 'হয়নি');
    expect(error).toMatchObject({ statusCode: 400, message: 'হয়নি' });
    expect(vi.mocked(console.warn).mock.calls[0]?.[0]).toContain('secret_table');
  });

  it('explains what the sender can act on', () => {
    expect(databaseError({ code: '54000', message: 'x' }).statusCode).toBe(429);
    expect(databaseError({ code: '42501', message: 'x' }).statusCode).toBe(403);
    expect(databaseError(null, 'হয়নি').message).toBe('হয়নি');
  });
});
