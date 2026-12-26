import { env } from '../config/env.js';
import { logger } from '../logger/logger.js';

/** A full page takes 45 to 90 seconds, and longer when the service is busy. */
const REQUEST_TIMEOUT_MS = 180_000;

export type GeminiErrorKind = 'not_configured' | 'invalid_key' | 'daily_quota' | 'rate_limit' | 'transient' | 'bad_request';

export class GeminiError extends Error {
  constructor(
    public readonly kind: GeminiErrorKind,
    message: string,
    public readonly retryAfterMs: number | null = null
  ) {
    super(message);
    this.name = 'GeminiError';
  }
}

export interface GeminiResult {
  text: string;
  inputTokens: number;
  outputTokens: number;
  model: string;
}

export function isGeminiConfigured(): boolean {
  return env.GEMINI_API_KEY.trim().length > 0;
}

/** Maps an HTTP failure to what the import runner should do next. */
export function classifyGeminiFailure(status: number, body: string): GeminiError {
  const seconds = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(body)?.[1]
    ?? /retry in (\d+(?:\.\d+)?)\s*s/i.exec(body)?.[1];
  const retryAfterMs = seconds ? Math.ceil(Number(seconds) * 1000) : null;

  if (status === 429) {
    return /per ?day|daily/i.test(body)
      ? new GeminiError('daily_quota', 'জেমিনির আজকের ফ্রি সীমা শেষ হয়েছে।')
      : new GeminiError('rate_limit', 'জেমিনির প্রতি মিনিটের সীমা পার হয়েছে।', retryAfterMs);
  }
  if (status === 401 || status === 403 || /API[ _]key not valid|API_KEY_INVALID/i.test(body)) {
    return new GeminiError('invalid_key', 'জেমিনি API key সঠিক নয় বা অনুমতি নেই।');
  }
  if (status === 408 || status >= 500) {
    return new GeminiError('transient', `জেমিনি সাময়িকভাবে সাড়া দিচ্ছে না (${status})।`, retryAfterMs);
  }
  return new GeminiError('bad_request', `জেমিনি অনুরোধটি নেয়নি (${status})।`);
}

/** Joins the text of every `model_output` step; thinking steps are ignored. */
export function readGeminiText(payload: unknown): string {
  const steps = (payload as { steps?: unknown } | null)?.steps;
  if (!Array.isArray(steps)) return '';
  return steps
    .filter((step) => step?.type === 'model_output' && Array.isArray(step.content))
    .flatMap((step) => step.content as Array<{ type?: string; text?: string }>)
    .filter((part) => part.type === 'text' && typeof part.text === 'string')
    .map((part) => part.text)
    .join('');
}

interface PageImage {
  base64: string;
  mimeType: string;
}

type InputPart =
  | { type: 'text'; text: string }
  | { type: 'image'; data: string; mime_type: string; resolution: 'ultra_high' };

export function readImageWithGemini(
  prompt: string,
  image: PageImage,
  fetchImpl: typeof fetch = fetch
): Promise<GeminiResult> {
  const input: InputPart[] = [
    { type: 'text', text: prompt },
    // Exam names and years are printed very small; the default sees half the detail.
    {
      type: 'image',
      data: image.base64,
      mime_type: image.mimeType,
      resolution: 'ultra_high',
    },
  ];
  return askForJson(input, fetchImpl);
}

export function writeWithGemini(
  prompt: string,
  fetchImpl: typeof fetch = fetch
): Promise<GeminiResult> {
  return askForJson([{ type: 'text', text: prompt }], fetchImpl);
}

/** Asks the main model, and the fallback model when that one does not respond. */
async function askForJson(input: InputPart[], fetchImpl: typeof fetch): Promise<GeminiResult> {
  if (!isGeminiConfigured()) {
    throw new GeminiError('not_configured', 'backend/.env ফাইলে GEMINI_API_KEY দেওয়া নেই।');
  }
  const model = env.GEMINI_MODEL;
  const fallback = env.GEMINI_FALLBACK_MODEL.trim();
  try {
    return await requestJson(model, input, fetchImpl);
  } catch (error) {
    // Google counts the free daily limit per model, so the fallback has its own.
    const kind = error instanceof GeminiError ? error.kind : null;
    if (!(kind === 'transient' || kind === 'daily_quota') || !fallback || fallback === model) {
      throw error;
    }
    logger.warn('Gemini model gave no answer, trying the fallback', { model, fallback, kind });
    try {
      return await requestJson(fallback, input, fetchImpl);
    } catch (second) {
      // A busy main model may be back in minutes; the fallback's used-up day is not the reason to wait.
      const usedUp = second instanceof GeminiError && second.kind === 'daily_quota';
      throw usedUp ? error : second;
    }
  }
}

async function requestJson(
  model: string,
  input: InputPart[],
  fetchImpl: typeof fetch
): Promise<GeminiResult> {
  let response: Response;
  try {
    response = await fetchImpl(`${env.GEMINI_API_BASE}/v1beta/interactions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': env.GEMINI_API_KEY.trim(),
      },
      body: JSON.stringify({
        model,
        // Nothing here needs a follow-up turn, so do not keep the page on Google's side.
        store: false,
        input,
        response_format: { type: 'text', mime_type: 'application/json' },
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new GeminiError('transient', 'জেমিনির সাথে সংযোগ করা যায়নি।');
  }

  if (!response.ok) {
    throw classifyGeminiFailure(response.status, await response.text().catch(() => ''));
  }

  const payload: unknown = await response.json().catch(() => null);
  const usage = (payload as { usage?: Record<string, unknown> } | null)?.usage ?? {};
  const text = readGeminiText(payload);
  if (!text) {
    throw new GeminiError('transient', 'জেমিনি খালি উত্তর দিয়েছে।');
  }
  return {
    text,
    inputTokens: Number(usage.total_input_tokens) || 0,
    // Thinking is billed as output but counted apart from it.
    outputTokens:
      (Number(usage.total_output_tokens) || 0) + (Number(usage.total_thought_tokens) || 0),
    model,
  };
}
