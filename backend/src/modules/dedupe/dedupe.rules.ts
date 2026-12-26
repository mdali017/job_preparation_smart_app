import { normalizeQuestionSegment } from '../questions/index.js';
import type {
  ComparableQuestion,
  DedupeThresholds,
  SemanticVerdict,
  SimilarQuestion,
} from './dedupe.types.js';

const MAX_RELATED = 5;

function correctOption(question: ComparableQuestion): string | null {
  if (!question.correct_option) return null;
  return question.options['abcd'.indexOf(question.correct_option)] ?? null;
}

/** Answers are compared by text, never by letter, because option order differs by source. */
export function correctAnswerText(question: ComparableQuestion): string | null {
  const option = correctOption(question);
  return option ? normalizeQuestionSegment(option) : null;
}

/** The answer is included: "জন্ম কত সালে" and "মৃত্যু কত সালে" read alike without it. */
export function embeddingText(question: ComparableQuestion): string {
  const answer = correctOption(question);
  return answer ? `${question.question_text}\nউত্তর: ${answer}` : question.question_text;
}

export function judgeSemantic(
  incoming: ComparableQuestion,
  similar: readonly SimilarQuestion[],
  thresholds: DedupeThresholds
): { verdict: SemanticVerdict; related: SimilarQuestion[] } {
  const answer = correctAnswerText(incoming);
  const options = new Set(incoming.options.map(normalizeQuestionSegment));
  const near = similar.filter((s) => s.similarity >= thresholds.auto_link_threshold);
  const same = near.find(
    (s) =>
      answer !== null &&
      answer === correctAnswerText(s) &&
      s.options.every((option) => options.has(normalizeQuestionSegment(option)))
  );
  const doubtful = near[0];

  return {
    verdict: same
      ? { kind: 'link', candidate: same }
      : doubtful
        ? { kind: 'review', candidate: doubtful }
        : { kind: 'new' },
    related: similar
      .filter(
        (s) =>
          s.similarity >= thresholds.related_threshold &&
          s.similarity < thresholds.auto_link_threshold
      )
      .slice(0, MAX_RELATED),
  };
}
