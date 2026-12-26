import { SECONDS_PER_QUESTION } from './tests.schema.js';
import type { SubjectShare, SubjectWeight } from './tests.types.js';

/** Splits `count` by weight so that the parts add up to exactly `count`. */
export function shareByWeight(count: number, weights: readonly SubjectWeight[]): Map<string, number> {
  const usable = weights.filter((w) => w.weight > 0);
  const total = usable.reduce((sum, w) => sum + w.weight, 0);
  if (total === 0) return new Map();
  const parts = usable.map((w) => {
    const exact = (count * w.weight) / total;
    return { id: w.subject_id, whole: Math.floor(exact), rest: exact - Math.floor(exact) };
  });
  // The questions lost by rounding down go to the largest remainders.
  let left = count - parts.reduce((sum, p) => sum + p.whole, 0);
  for (const part of [...parts].sort((a, b) => b.rest - a.rest)) {
    if (left === 0) break;
    part.whole += 1;
    left -= 1;
  }
  return new Map(parts.map((p) => [p.id, p.whole]));
}

export function planShares(
  count: number,
  weights: readonly SubjectWeight[],
  available: ReadonlyMap<string, number>
): SubjectShare[] {
  const wanted = shareByWeight(count, weights);
  return weights
    .filter((w) => (wanted.get(w.subject_id) ?? 0) > 0)
    .map((w) => ({
      subject_id: w.subject_id,
      name_bn: w.name_bn,
      wanted: wanted.get(w.subject_id) ?? 0,
      available: available.get(w.subject_id) ?? 0,
    }));
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

/** The final question list, subject after subject like a real paper. */
export function pickTestQuestions(
  drawn: ReadonlyArray<{ question_id: string; subject_id: string }>,
  count: number,
  shares: readonly SubjectShare[],
  subjectOrder: readonly string[],
  random: () => number = Math.random
): string[] {
  const place = (id: string) => {
    const index = subjectOrder.indexOf(id);
    return index === -1 ? subjectOrder.length : index;
  };
  const chosen =
    shares.length > 0
      ? shares.flatMap((share) =>
          shuffle(drawn.filter((q) => q.subject_id === share.subject_id), random).slice(0, share.wanted)
        )
      : shuffle(drawn, random).slice(0, count);
  return chosen
    .sort((a, b) => place(a.subject_id) - place(b.subject_id))
    .map((q) => q.question_id);
}

export function durationSeconds(duration: 'auto' | number | null, questions: number): number | null {
  if (duration === null) return null;
  return duration === 'auto' ? Math.max(60, questions * SECONDS_PER_QUESTION) : duration * 60;
}
