import { describe, expect, it, vi } from 'vitest';
import { createMemoryStore, type QueuedAnswer } from '@/lib/db/answerQueue';
import { AnswerSync, type SendResult, type SyncStatus } from './answerSync';
import { createServerClock, formatClock } from './serverClock';

const answer = (question_id: string, option: 'a' | 'b', at = '2026-12-25T10:00:00.000Z') => ({
  question_id,
  option,
  marked: false,
  at,
});

function setup(send: (answers: QueuedAnswer[]) => Promise<SendResult>, store = createMemoryStore()) {
  const statuses: SyncStatus[] = [];
  const onOver = vi.fn();
  const sender = vi.fn(send);
  const sync = new AnswerSync({
    testId: 't',
    store,
    send: sender,
    onStatus: (status) => statuses.push(status),
    onOver,
    retryMs: 20,
  });
  return { sync, store, statuses, onOver, sender };
}

describe('AnswerSync', () => {
  it('keeps answers while offline and sends them together afterwards', async () => {
    let online = false;
    const { sync, store, statuses, sender } = setup(async () => (online ? 'ok' : 'failed'));
    await sync.record(answer('q1', 'a'));
    await sync.record(answer('q2', 'b'));
    expect(statuses.at(-1)).toBe('offline');
    expect(await store.list('t')).toHaveLength(2);

    online = true;
    expect(await sync.flush()).toBe(true);
    expect(sender.mock.lastCall?.[0].map((a) => a.question_id)).toEqual(['q1', 'q2']);
    expect(await store.list('t')).toHaveLength(0);
    sync.stop();
  });

  it('tries again by itself', async () => {
    let calls = 0;
    const { sync, statuses } = setup(async () => (++calls < 3 ? 'failed' : 'ok'));
    await sync.record(answer('q1', 'a'));
    await vi.waitFor(() => expect(statuses.at(-1)).toBe('saved'));
    expect(calls).toBe(3);
  });

  it('does not lose a choice changed while the old one was on its way', async () => {
    let release = () => {};
    const sent: string[] = [];
    const { sync, store } = setup(async (answers) => {
      sent.push(answers[0]!.option!);
      if (sent.length === 1) await new Promise<void>((resolve) => (release = resolve));
      return 'ok';
    });
    const first = sync.record(answer('q1', 'a'));
    await vi.waitFor(() => expect(sent).toEqual(['a']));
    const second = sync.record(answer('q1', 'b', '2026-12-25T10:00:01.000Z'));
    await Promise.resolve();
    release();
    await Promise.all([first, second]);
    expect(sent).toEqual(['a', 'b']);
    expect(await store.list('t')).toHaveLength(0);
  });

  it('stops when the test is over', async () => {
    const { sync, store, onOver } = setup(async () => 'over');
    await sync.record(answer('q1', 'a'));
    expect(onOver).toHaveBeenCalledTimes(1);
    expect(await store.list('t')).toHaveLength(0);
  });

  it('finds the answers of an earlier visit', async () => {
    const store = createMemoryStore();
    await store.put({ ...answer('q1', 'a'), test_id: 't' });
    const { sync, sender } = setup(async () => 'ok', store);
    await sync.flush();
    expect(sender).toHaveBeenCalledTimes(1);
  });
});

describe('server clock', () => {
  it('ignores a wrong or changed device clock', () => {
    let ticks = 1000;
    const clock = createServerClock(() => ticks);
    vi.useFakeTimers({ now: new Date('2030-01-01T00:00:00Z') });
    ticks = 1200;
    clock.sync('2026-12-25T10:00:00.000Z', 1000);
    ticks += 5000;
    vi.setSystemTime(new Date('2020-01-01T00:00:00Z'));
    // Half of the 200 ms round trip has already passed when the answer arrives.
    expect(clock.now()).toBe(Date.parse('2026-12-25T10:00:05.100Z'));
    vi.useRealTimers();
  });

  it('formats the time left', () => {
    expect(formatClock(3_725_000)).toBe('1:02:05');
    expect(formatClock(59_100)).toBe('01:00');
    expect(formatClock(-5)).toBe('00:00');
  });
});
