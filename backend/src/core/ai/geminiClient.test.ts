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

  it('does not spend a second request on a wrong key or a per-minute limit', async () => {
    for (const status of [401, 429]) {
      const fetchMock = vi.fn().mockResolvedValue(new Response('per minute', { status }));
      await expect(readImageWithGemini('p', image, fetchMock)).rejects.toThrow();
      expect(fetchMock).toHaveBeenCalledTimes(1);
    }
  });

  const usedUp = () => new Response('limit: 20 requests per day', { status: 429 });
  const busy = () => new Response('', { status: 503 });

  it('goes on with the fallback model when the main one has used up its day', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(usedUp()).mockResolvedValueOnce(answer());
    expect((await readImageWithGemini('p', image, fetchMock)).model).toBe('spare');
  });

  it.each([
    ['both days are used up', usedUp, usedUp, 'daily_quota'],
    ['only the fallback has used up its day', busy, usedUp, 'transient'],
    ['the fallback is busy', usedUp, busy, 'transient'],
  ])('says when to come back: %s', async (_name, main, spare, kind) => {
    const fetchMock = vi.fn().mockResolvedValueOnce(main()).mockResolvedValueOnce(spare());
    await expect(readImageWithGemini('p', image, fetchMock)).rejects.toMatchObject({ kind });
  });

  it('counts thinking as output', async () => {
    const body = { ...(await answer().json()), usage: { total_input_tokens: 3, total_output_tokens: 5, total_thought_tokens: 7 } };
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(body)));
    expect(await readImageWithGemini('p', image, fetchMock)).toMatchObject({ inputTokens: 3, outputTokens: 12 });
  });
});
