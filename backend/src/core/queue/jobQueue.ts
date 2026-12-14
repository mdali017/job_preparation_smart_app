import { logger } from '../logger/logger.js';

export interface QueuedJob<T = unknown> {
  id: string;
  idempotencyKey?: string;
  run: () => Promise<T>;
  maxRetries?: number;
}

export class BoundedJobQueue {
  private readonly pending: QueuedJob[] = [];
  private readonly seenKeys = new Set<string>();
  private activeCount = 0;

  constructor(private readonly concurrency = 3) {}

  enqueue<T>(job: QueuedJob<T>): boolean {
    if (job.idempotencyKey && this.seenKeys.has(job.idempotencyKey)) {
      return false;
    }
    if (job.idempotencyKey) {
      this.seenKeys.add(job.idempotencyKey);
    }
    this.pending.push(job);
    void this.drain();
    return true;
  }

  private async drain(): Promise<void> {
    while (this.activeCount < this.concurrency && this.pending.length > 0) {
      const nextJob = this.pending.shift();
      if (!nextJob) return;

      this.activeCount += 1;
      void this.executeWithRetry(nextJob).finally(() => {
        this.activeCount -= 1;
        void this.drain();
      });
    }
  }

  private async executeWithRetry(job: QueuedJob): Promise<void> {
    const maxRetries = job.maxRetries ?? 3;
    let attempt = 0;

    while (attempt <= maxRetries) {
      try {
        await job.run();
        return;
      } catch (error) {
        attempt += 1;
        logger.warn('Background job failed', {
          jobId: job.id,
          attempt,
          error: error instanceof Error ? error.message : String(error),
        });
        if (attempt > maxRetries) {
          logger.error('Background job exhausted retries', { jobId: job.id });
          return;
        }
        const delayMs = 250 * 2 ** (attempt - 1);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }
}
