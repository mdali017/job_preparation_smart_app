import type { AnswerStore, QueuedAnswer } from '@/lib/db/answerQueue';

export type SyncStatus = 'saved' | 'saving' | 'offline';
/** `over`: the test has ended, so the server takes no more answers. */
export type SendResult = 'ok' | 'over' | 'failed';

interface AnswerSyncOptions {
  testId: string;
  store: AnswerStore;
  send: (answers: QueuedAnswer[]) => Promise<SendResult>;
  onStatus: (status: SyncStatus) => void;
  onOver: () => void;
  retryMs?: number;
}

/**
 * Keeps every answer on the device first and then sends it. Whatever cannot be sent waits
 * and goes out together once the connection is back.
 */
export class AnswerSync {
  private running: Promise<boolean> | null = null;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private stopped = false;

  constructor(private readonly options: AnswerSyncOptions) {}

  async record(answer: Omit<QueuedAnswer, 'test_id'>): Promise<void> {
    await this.options.store.put({ ...answer, test_id: this.options.testId });
    await this.flush();
  }

  /** Resolves to true when the server has everything. */
  flush(): Promise<boolean> {
    this.running ??= this.sendAll().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async sendAll(): Promise<boolean> {
    const { store, testId, send, onStatus, onOver, retryMs = 5000 } = this.options;
    if (this.retry) clearTimeout(this.retry);
    this.retry = null;

    // Looks again after each round: more answers may have been given meanwhile.
    for (;;) {
      const waiting = await store.list(testId);
      if (this.stopped) return false;
      if (waiting.length === 0) {
        onStatus('saved');
        return true;
      }
      onStatus('saving');
      const result = await send(waiting).catch((): SendResult => 'failed');
      if (this.stopped) return false;
      if (result === 'over') {
        await store.clear(testId);
        onStatus('saved');
        onOver();
        return false;
      }
      if (result === 'failed') {
        onStatus('offline');
        this.retry = setTimeout(() => void this.flush(), retryMs);
        return false;
      }
      await Promise.all(waiting.map((answer) => store.remove(answer)));
    }
  }

  stop(): void {
    this.stopped = true;
    if (this.retry) clearTimeout(this.retry);
  }
}
