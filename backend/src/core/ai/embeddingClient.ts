import { env } from '../config/env.js';
import { classifyGeminiFailure, GeminiError, isGeminiConfigured } from './geminiClient.js';

/** Matches the `questions.embedding vector(1536)` column. */
const DIMENSIONS = 1536;
export const MAX_EMBEDDING_BATCH = 100;
const REQUEST_TIMEOUT_MS = 30_000;

/** One vector per text, in the same order. Closer vectors mean closer meaning. */
export async function embedTexts(
  texts: readonly string[],
  fetchImpl: typeof fetch = fetch
): Promise<number[][]> {
  if (texts.length === 0) return [];
  if (!isGeminiConfigured()) {
    throw new GeminiError('not_configured', 'backend/.env ফাইলে GEMINI_API_KEY দেওয়া নেই।');
  }
  const model = `models/${env.GEMINI_EMBEDDING_MODEL}`;

  let response: Response;
  try {
    response = await fetchImpl(
      `${env.GEMINI_API_BASE}/v1beta/${model}:batchEmbedContents`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': env.GEMINI_API_KEY.trim(),
        },
        body: JSON.stringify({
          requests: texts.map((text) => ({
            model,
            content: { parts: [{ text }] },
            taskType: 'SEMANTIC_SIMILARITY',
            outputDimensionality: DIMENSIONS,
          })),
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      }
    );
  } catch {
    throw new GeminiError('transient', 'জেমিনির সাথে সংযোগ করা যায়নি।');
  }
  if (!response.ok) {
    throw classifyGeminiFailure(response.status, await response.text().catch(() => ''));
  }

  const payload = (await response.json().catch(() => null)) as {
    embeddings?: Array<{ values?: number[] }>;
  } | null;
  const vectors = (payload?.embeddings ?? []).map((e) => e.values ?? []);
  if (vectors.length !== texts.length || vectors.some((v) => v.length !== DIMENSIONS)) {
    throw new GeminiError('transient', 'জেমিনির এমবেডিং উত্তর অসম্পূর্ণ।');
  }
  return vectors;
}
