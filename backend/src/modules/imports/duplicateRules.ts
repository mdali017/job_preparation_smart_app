import {
  correctAnswerText,
  type ComparableQuestion,
  type SimilarQuestion,
} from '../dedupe/index.js';
import { normalizeQuestionSegment } from '../questions/index.js';

export type DuplicateCandidate = SimilarQuestion;

export type DuplicateVerdict =
  | { kind: 'new' }
  /** Same question: add the exam to the existing one instead of storing it again. */
  | { kind: 'link'; candidate: DuplicateCandidate }
  /** Same question, but the two sources print different answers. */
  | { kind: 'conflict'; candidate: DuplicateCandidate }
  /** Looks the same but is worded differently; an editor decides. */
  | { kind: 'review'; candidate: DuplicateCandidate };

export function judgeDuplicate(
  incoming: ComparableQuestion,
  candidates: readonly DuplicateCandidate[]
): DuplicateVerdict {
  const stem = normalizeQuestionSegment(incoming.question_text);
  const options = new Set(incoming.options.map(normalizeQuestionSegment));
  const answer = correctAnswerText(incoming);
  let review: DuplicateCandidate | null = null;

  for (const candidate of candidates) {
    const shared = candidate.options.filter((o) => options.has(normalizeQuestionSegment(o))).length;
    const otherAnswer = correctAnswerText(candidate);

    if (shared === 4 && normalizeQuestionSegment(candidate.question_text) === stem) {
      return answer && otherAnswer && answer !== otherAnswer
        ? { kind: 'conflict', candidate }
        : { kind: 'link', candidate };
    }

    // A shared stem alone proves nothing ("নিচের কোনটি সঠিক?"), so options or the answer must agree too.
    const sameAnswer = answer !== null && answer === otherAnswer;
    const looksSame =
      (candidate.similarity >= 0.7 && shared >= 3) ||
      (candidate.similarity >= 0.9 && (shared >= 2 || sameAnswer));
    if (looksSame && !review) review = candidate;
  }

  return review ? { kind: 'review', candidate: review } : { kind: 'new' };
}
