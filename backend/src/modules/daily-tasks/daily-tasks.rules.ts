import { addDays, dhakaDate } from '../../shared/dhakaDate.js';
import type { PoolQuestion } from './daily-tasks.types.js';

/** A question answered wrongly comes back after this many days. */
export const REVIEW_AFTER_DAYS = [1, 3, 7] as const;
const NO_REPEAT_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface PickInput {
  goal: number;
  /** Mistakes to repeat today, most recent first. */
  due: readonly string[];
  /** Unseen questions first, then the ones seen longest ago. */
  pool: readonly PoolQuestion[];
  /** Subject weights from the exam syllabus. Null shares the questions equally. */
  weights: ReadonlyMap<string, number> | null;
  /** Lets questions from the last 30 days fill what is left. */
  allowRecent: boolean;
  now: Date;
}

/** The day's questions: due mistakes, then new ones by syllabus weight, then old ones. */
export function pickDailyQuestions(input: PickInput): string[] {
  const { goal, due, now } = input;
  const picked = new Set(due.slice(0, goal));
  const cutoff = now.getTime() - NO_REPEAT_DAYS * DAY_MS;

  const inSyllabus = input.pool.filter((q) => (input.weights?.get(q.subject_id) ?? 0) > 0);
  const weights = inSyllabus.length > 0 ? input.weights : null;
  const pool = (weights ? inSyllabus : input.pool).filter((q) => !picked.has(q.question_id));
  const isRecent = (q: PoolQuestion) =>
    q.last_attempt_at !== null && new Date(q.last_attempt_at).getTime() >= cutoff;

  const bySubject = new Map<string, string[]>();
  for (const question of pool.filter((q) => !isRecent(q))) {
    const list = bySubject.get(question.subject_id) ?? [];
    list.push(question.question_id);
    bySubject.set(question.subject_id, list);
  }

  // Each turn goes to the subject furthest behind its share, so 35:30:15 stays in proportion.
  const given = new Map<string, number>();
  while (picked.size < goal) {
    const next = [...bySubject.entries()]
      .filter(([, questions]) => questions.length > 0)
      .map(([subject, questions]) => ({
        subject,
        questions,
        claim: (weights?.get(subject) ?? 1) / (2 * (given.get(subject) ?? 0) + 1),
      }))
      .sort((a, b) => b.claim - a.claim)[0];
    if (!next) break;
    picked.add(next.questions.shift()!);
    given.set(next.subject, (given.get(next.subject) ?? 0) + 1);
  }

  if (picked.size === 0 || input.allowRecent) {
    const recent = pool
      .filter(isRecent)
      .sort((a, b) => (a.last_attempt_at ?? '').localeCompare(b.last_attempt_at ?? ''));
    for (const question of recent) {
      if (picked.size >= goal) break;
      picked.add(question.question_id);
    }
  }
  return [...picked];
}

export function reviewDays(today: string): string[] {
  return REVIEW_AFTER_DAYS.map((days) => addDays(today, -days));
}

/** Today counts once it is done; until then the streak up to yesterday still stands. */
export function computeStreak(
  finished: ReadonlyArray<{ task_date: string; completed_at: string | null }>,
  today: string
): number {
  const days = new Set(
    finished
      .filter((t) => t.completed_at !== null && dhakaDate(new Date(t.completed_at)) === t.task_date)
      .map((t) => t.task_date)
  );
  let day = days.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(day)) {
    streak += 1;
    day = addDays(day, -1);
  }
  return streak;
}
