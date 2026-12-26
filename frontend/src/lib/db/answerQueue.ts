import type { OptionKey } from '@/types/database.types';

export interface QueuedAnswer {
  test_id: string;
  question_id: string;
  option: OptionKey | null;
  marked: boolean;
  /** Server time of the choice; the newest one wins. */
  at: string;
}

/** Answers that have not reached the server yet; they survive a closed tab. */
export interface AnswerStore {
  put(answer: QueuedAnswer): Promise<void>;
  list(testId: string): Promise<QueuedAnswer[]>;
  /** Removes an answer unless a newer one took its place meanwhile. */
  remove(answer: QueuedAnswer): Promise<void>;
  clear(testId: string): Promise<void>;
}

export function createMemoryStore(): AnswerStore {
  const answers = new Map<string, QueuedAnswer>();
  const key = (a: QueuedAnswer) => `${a.test_id}:${a.question_id}`;
  return {
    put: async (answer) => void answers.set(key(answer), answer),
    list: async (testId) => [...answers.values()].filter((a) => a.test_id === testId),
    remove: async (answer) => {
      if (answers.get(key(answer))?.at === answer.at) answers.delete(key(answer));
    },
    clear: async (testId) => {
      for (const [id, answer] of answers) if (answer.test_id === testId) answers.delete(id);
    },
  };
}

const DATABASE = 'chakri-prep';
const TABLE = 'answers';
const BY_TEST = 'by_test';

const done = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

async function openIndexedDb(): Promise<AnswerStore> {
  const opening = indexedDB.open(DATABASE, 1);
  opening.onupgradeneeded = () => {
    opening.result
      .createObjectStore(TABLE, { keyPath: ['test_id', 'question_id'] })
      .createIndex(BY_TEST, 'test_id');
  };
  const db = await done(opening);
  const table = (mode: IDBTransactionMode) => db.transaction(TABLE, mode).objectStore(TABLE);
  const list = (testId: string) =>
    done(table('readonly').index(BY_TEST).getAll(testId) as IDBRequest<QueuedAnswer[]>);

  return {
    put: async (answer) => void (await done(table('readwrite').put(answer))),
    list,
    remove: async (answer) => {
      const store = table('readwrite');
      const key = [answer.test_id, answer.question_id];
      const current = await done(store.get(key) as IDBRequest<QueuedAnswer | undefined>);
      if (current?.at === answer.at) await done(store.delete(key));
    },
    clear: async (testId) => {
      const waiting = await list(testId);
      const store = table('readwrite');
      await Promise.all(waiting.map((a) => done(store.delete([a.test_id, a.question_id]))));
    },
  };
}

let shared: Promise<AnswerStore> | null = null;

/** Private windows of some browsers have no IndexedDB; the tab's memory has to do then. */
export function getAnswerStore(): Promise<AnswerStore> {
  shared ??= openIndexedDb().catch(() => createMemoryStore());
  return shared;
}
