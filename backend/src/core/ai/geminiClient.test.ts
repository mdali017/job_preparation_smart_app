import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../config/env.js';
import { readImageWithGemini } from './geminiClient.js';

const saved = { ...env };
beforeEach(() => {
  Object.assign(env, { GEMINI_API_KEY: 'key', GEMINI_MODEL: 'main', GEMINI_FALLBACK_MODEL: 'spare' });
});
afterEach(() => Object.assign(env, saved));

const answer = () =>
  new Response(
    JSON.stringify({ steps: [{ type: 'model_output', content: [{ type: 'text', text: '{}' }] }] })
  );
const image = { base64: '', mimeType: 'image/jpeg' };
const modelsOf = (fetchMock: ReturnType<typeof vi.fn>) =>
  fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body).model);

describe('readImageWithGemini', () => {
  it('tries the fallback model once when the main one is overloaded', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response('', { status: 503 })).mockResolvedValueOnce(answer());
    const result = await readImageWithGemini('p', image, fetchMock);
    expect(result.model).toBe('spare');
    expect(modelsOf(fetchMock)).toEqual(['main', 'spare']);
  });

  it('does not spend a second request on a wrong key or a used-up quota', async () => {
    for (const status of [401, 429]) {
      const fetchMock = vi.fn().mockResolvedValue(new Response('per day', { status }));
      await expect(readImageWithGemini('p', image, fetchMock)).rejects.toThrow();
      expect(fetchMock).toHaveBeenCalledTimes(1);
    }
  });
});
