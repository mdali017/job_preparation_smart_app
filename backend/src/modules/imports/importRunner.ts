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
import { turnImage, type PageImage } from './pageImage.js';
import { parseExtraction, SidewaysPageError } from './parseExtraction.js';

const MAX_ATTEMPTS = 4;
const HOUR_MS = 60 * 60 * 1000;
/** The first pause; each later one is twice as long, so five of them last about five hours. */
const BUSY_PAUSE_MS = 10 * 60 * 1000;
/** After this many pauses the page itself is probably the problem. */
const MAX_BUSY_PAUSES = 5;
/** One turn is normal; a second corrects a turn the wrong way round. */
const MAX_TURNS = 2;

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
  turnImage?: typeof turnImage;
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
      const stop = error instanceof GeminiError ? this.stopReason(error, page) : null;
      if (stop) {
        const busy = error instanceof GeminiError && error.kind === 'transient';
        await repository.setPageStatus(page.id, {
          status: 'pending',
          ...(busy ? { retry_count: page.retry_count + 1 } : {}),
        });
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
  private stopReason(error: GeminiError, page: ImportPageDto) {
    switch (error.kind) {
      case 'transient':
        return page.retry_count < MAX_BUSY_PAUSES
          ? {
              paused_until: new Date(
                this.deps.now().getTime() + BUSY_PAUSE_MS * 2 ** page.retry_count
              ).toISOString(),
              error_message: `${error.message} কিছুক্ষণ পর বাকি পাতা নিজে থেকেই চলবে।`,
            }
          : null;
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

  /** The page is already read, so a storage problem here must not cost a second reading. */
  private async keepUprightImage(repository: ImportsRepository, page: ImportPageDto, image: PageImage) {
    try {
      await repository.replaceImage(page.image_path, image);
    } catch (error) {
      logger.warn('Upright page photo was not stored', { page: page.id, error: String(error) });
    }
  }

  private async extract(
    repository: ImportsRepository,
    imp: ImportDto,
    page: ImportPageDto
  ): Promise<PageExtraction> {
    let image = await repository.downloadImage(page.image_path);
    const basePrompt = buildExtractionPrompt(imp.source_type);
    let prompt = basePrompt;
    let turns = 0;
    let badAnswers = 0;

    for (let attempt = 1; ; attempt += 1) {
      let answer = '';
      try {
        const result = await this.deps.readImage(prompt, image);
        const { token_usage: used } = await repository.getImport(imp.id);
        await repository.updateImport(imp.id, {
          token_usage: {
            input: (used.input ?? 0) + result.inputTokens,
            output: (used.output ?? 0) + result.outputTokens,
          },
        });
        answer = result.text;
        const extraction = parseExtraction(answer);
        if (turns > 0) await this.keepUprightImage(repository, page, image);
        return extraction;
      } catch (error) {
        if (error instanceof SidewaysPageError && turns < MAX_TURNS) {
          turns += 1;
          attempt -= 1;
          image = await (this.deps.turnImage ?? turnImage)(image, error.turn);
          continue;
        }
        const badShape = error instanceof AppError && !(error instanceof SidewaysPageError);
        const retryable =
          badShape ||
          (error instanceof GeminiError &&
            (error.kind === 'transient' || error.kind === 'rate_limit'));
        if (badShape) {
          badAnswers += 1;
          logger.warn('AI answer could not be read', {
            pageNo: page.page_no,
            reason: error.message,
            details: error.details,
            length: answer.length,
            end: answer.slice(-120),
          });
        }
        // A badly shaped answer gets one more chance; it costs a request from the daily quota.
        if (!retryable || badAnswers >= 2 || attempt >= MAX_ATTEMPTS) throw error;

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
