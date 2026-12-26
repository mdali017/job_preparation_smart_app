import { GeminiError, readImageWithGemini } from '../../core/ai/geminiClient.js';
import { getSupabaseAdminClient } from '../../core/database/supabaseClient.js';
import { AppError } from '../../core/errors/AppError.js';
import { logger } from '../../core/logger/logger.js';
import { BoundedJobQueue } from '../../core/queue/jobQueue.js';
import { createSemanticSearch, noSemanticIndex, type SemanticSearch } from '../dedupe/index.js';
import { buildExtractionPrompt } from './extractionPrompt.js';
import { ImportsRepository } from './imports.repository.js';
import type { PageExtraction } from './imports.schema.js';
import type { ImportDto, ImportPageDto } from './imports.types.js';
import { refreshImport, storePageExtraction } from './pageProcessor.js';
import { parseExtraction } from './parseExtraction.js';

const MAX_ATTEMPTS = 4;
const HOUR_MS = 60 * 60 * 1000;

/** Gemini's daily free quota resets at midnight Pacific time; waits a few minutes past it. */
export function nextDailyReset(now: Date): Date {
  const [hour = 0, minute = 0] = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Los_Angeles',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
    .format(now)
    .split(':')
    .map(Number);
  return new Date(now.getTime() + (24 * 60 - (hour * 60 + minute) + 5) * 60 * 1000);
}

export interface ImportRunnerDeps {
  repository: () => ImportsRepository;
  semantic?: () => SemanticSearch;
  readImage: typeof readImageWithGemini;
  now: () => Date;
  wait: (ms: number) => Promise<void>;
}

const defaultDeps: ImportRunnerDeps = {
  repository: () => new ImportsRepository(getSupabaseAdminClient()),
  semantic: () => createSemanticSearch(getSupabaseAdminClient()),
  readImage: readImageWithGemini,
  now: () => new Date(),
  wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

/** Reads pending pages one by one, which keeps a free API key under its per-minute limit. */
export class ImportRunner {
  private readonly queue = new BoundedJobQueue(1);
  private readonly active = new Set<string>();

  constructor(private readonly deps: ImportRunnerDeps = defaultDeps) {}

  start(importId: string): void {
    if (this.active.has(importId)) return;
    this.active.add(importId);
    this.queue.enqueue({
      id: `import:${importId}`,
      maxRetries: 0,
      run: () => this.run(importId).finally(() => this.active.delete(importId)),
    });
  }

  /** Picks up imports whose pause is over, e.g. after the daily quota has reset. */
  async resume(): Promise<void> {
    for (const id of await this.deps.repository().listResumable(this.deps.now())) {
      this.start(id);
    }
  }

  async run(importId: string): Promise<void> {
    const repository = this.deps.repository();
    const imp = await repository.getImport(importId);
    await repository.updateImport(importId, {
      status: 'processing',
      paused_until: null,
      error_message: null,
    });

    // Looked up again each round: an editor may paste a page while this is running.
    for (;;) {
      const page = (await repository.listPages(importId)).find((p) => p.status === 'pending');
      if (!page) break;
      if ((await this.readPage(repository, imp, page)) === 'stop') return;
    }
    await refreshImport(repository, importId);
  }

  private async readPage(
    repository: ImportsRepository,
    imp: ImportDto,
    page: ImportPageDto
  ): Promise<'next' | 'stop'> {
    await repository.setPageStatus(page.id, { status: 'processing', error_message: null });
    try {
      const extraction = await this.extract(repository, imp, page);
      const semantic = this.deps.semantic?.() ?? noSemanticIndex;
      await storePageExtraction(repository, imp, page, extraction, 'gemini', semantic);
      return 'next';
    } catch (error) {
      const stop = error instanceof GeminiError ? this.stopReason(error) : null;
      if (stop) {
        await repository.setPageStatus(page.id, { status: 'pending' });
        await repository.updateImport(imp.id, stop);
        return 'stop';
      }
      const message = error instanceof Error ? error.message : String(error);
      logger.warn('Import page failed', { importId: imp.id, pageNo: page.page_no, message });
      await repository.setPageStatus(page.id, { status: 'failed', error_message: message });
      return 'next';
    }
  }

  /** Errors that would hit every remaining page too, so the run stops instead of failing them. */
  private stopReason(error: GeminiError) {
    switch (error.kind) {
      case 'daily_quota':
        return {
          paused_until: nextDailyReset(this.deps.now()).toISOString(),
          error_message: `${error.message} সীমা নতুন হলে বাকি পাতা নিজে থেকেই চলবে, অথবা এখনই কপি-পেস্ট ব্যবহার করুন।`,
        };
      case 'rate_limit':
        return {
          paused_until: new Date(this.deps.now().getTime() + HOUR_MS).toISOString(),
          error_message: `${error.message} এক ঘণ্টা পর বাকি পাতা নিজে থেকেই চলবে।`,
        };
      case 'not_configured':
      case 'invalid_key':
        return { status: 'uploaded' as const, error_message: error.message };
      default:
        return null;
    }
  }

  private async extract(
    repository: ImportsRepository,
    imp: ImportDto,
    page: ImportPageDto
  ): Promise<PageExtraction> {
    const image = await repository.downloadImage(page.image_path);
    const basePrompt = buildExtractionPrompt(imp.source_type);
    let prompt = basePrompt;

    for (let attempt = 1; ; attempt += 1) {
      try {
        const result = await this.deps.readImage(prompt, image);
        const { token_usage: used } = await repository.getImport(imp.id);
        await repository.updateImport(imp.id, {
          token_usage: {
            input: (used.input ?? 0) + result.inputTokens,
            output: (used.output ?? 0) + result.outputTokens,
          },
        });
        return parseExtraction(result.text);
      } catch (error) {
        const badShape = error instanceof AppError;
        const retryable =
          badShape ||
          (error instanceof GeminiError &&
            (error.kind === 'transient' || error.kind === 'rate_limit'));
        // A badly shaped answer gets one more chance; it costs a request from the daily quota.
        if (!retryable || attempt >= (badShape ? 2 : MAX_ATTEMPTS)) throw error;

        if (error instanceof AppError) {
          const details = Array.isArray(error.details) ? error.details.join('; ') : 'invalid JSON';
          prompt = `${basePrompt}\n\nYour previous answer was rejected: ${details}. Return the corrected, complete JSON object only.`;
        } else if (error instanceof GeminiError) {
          const fallback = error.kind === 'rate_limit' ? 30_000 : 1000 * 2 ** attempt;
          await this.deps.wait(Math.min(error.retryAfterMs ?? fallback, 90_000));
        }
      }
    }
  }
}

export const importRunner = new ImportRunner();
