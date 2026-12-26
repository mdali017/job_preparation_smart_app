import { normalizeQuestionSegment, type OptionKey } from '../questions/index.js';

/** Measures what the AI read against questions typed by hand from the same photo. */
export interface ScoredQuestion {
  q_no: number | null;
  question_text: string;
  options: readonly string[];
  correct_option: OptionKey | null;
  confidence?: number;
}

export interface Mismatch {
  q_no: number | null;
  field: 'missing' | 'question_text' | 'option' | 'correct_option';
  expected: string;
  actual: string;
}

export interface ExtractionScore {
  expected: number;
  found: number;
  exactText: number;
  /** Sum of text similarity (0 to 1) over the found questions. */
  similarity: number;
  options: number;
  rightOptions: number;
  answers: number;
  rightAnswers: number;
  /** AI confidence, kept apart so one can see whether it warns about wrong questions. */
  confidenceWhenRight: number[];
  confidenceWhenWrong: number[];
  mismatches: Mismatch[];
}

/** 1 = same text, 0 = nothing in common (Levenshtein distance over the longer text). */
export function textSimilarity(a: string, b: string): number {
  const left = [...a];
  const right = [...b];
  if (left.length === 0 && right.length === 0) return 1;
  let row = right.map((_, i) => i + 1);
  left.forEach((char, i) => {
    let diagonal = i;
    let before = i + 1;
    row = row.map((above, j) => {
      const cost = Math.min(above + 1, before + 1, diagonal + (char === right[j] ? 0 : 1));
      diagonal = above;
      before = cost;
      return cost;
    });
  });
  const distance = right.length === 0 ? left.length : row[row.length - 1]!;
  return 1 - distance / Math.max(left.length, right.length);
}

const SAME_QUESTION_FROM = 0.6;

export function scoreExtraction(
  expected: readonly ScoredQuestion[],
  actual: readonly ScoredQuestion[]
): ExtractionScore {
  const score: ExtractionScore = {
    expected: expected.length,
    found: 0,
    exactText: 0,
    similarity: 0,
    options: 0,
    rightOptions: 0,
    answers: 0,
    rightAnswers: 0,
    confidenceWhenRight: [],
    confidenceWhenWrong: [],
    mismatches: [],
  };
  const left = [...actual];

  for (const wanted of expected) {
    const stem = normalizeQuestionSegment(wanted.question_text);
    const best = left
      .map((question) => ({
        question,
        similarity: textSimilarity(stem, normalizeQuestionSegment(question.question_text)),
      }))
      .sort((a, b) => b.similarity - a.similarity)[0];
    if (!best || best.similarity < SAME_QUESTION_FROM) {
      score.mismatches.push({
        q_no: wanted.q_no,
        field: 'missing',
        expected: wanted.question_text,
        actual: '',
      });
      continue;
    }

    const { question: got, similarity } = best;
    left.splice(left.indexOf(got), 1);
    score.found += 1;
    score.similarity += similarity;
    const before = score.mismatches.length;
    const miss = (field: Mismatch['field'], want: string, have: string) =>
      score.mismatches.push({ q_no: wanted.q_no, field, expected: want, actual: have });

    if (similarity === 1) score.exactText += 1;
    else miss('question_text', wanted.question_text, got.question_text);

    wanted.options.forEach((option, index) => {
      const read = got.options[index] ?? '';
      score.options += 1;
      if (normalizeQuestionSegment(option) === normalizeQuestionSegment(read)) score.rightOptions += 1;
      else miss('option', option, read);
    });

    if (wanted.correct_option) {
      score.answers += 1;
      if (got.correct_option === wanted.correct_option) score.rightAnswers += 1;
      else miss('correct_option', wanted.correct_option, got.correct_option ?? '');
    }
    if (got.confidence !== undefined) {
      const right = score.mismatches.length === before;
      (right ? score.confidenceWhenRight : score.confidenceWhenWrong).push(got.confidence);
    }
  }
  return score;
}

type CountKey = {
  [K in keyof ExtractionScore]: ExtractionScore[K] extends number ? K : never;
}[keyof ExtractionScore];

export function addScores(scores: readonly ExtractionScore[]): ExtractionScore {
  const sum = (key: CountKey) => scores.reduce((total, s) => total + s[key], 0);
  return {
    expected: sum('expected'),
    found: sum('found'),
    exactText: sum('exactText'),
    similarity: sum('similarity'),
    options: sum('options'),
    rightOptions: sum('rightOptions'),
    answers: sum('answers'),
    rightAnswers: sum('rightAnswers'),
    confidenceWhenRight: scores.flatMap((s) => s.confidenceWhenRight),
    confidenceWhenWrong: scores.flatMap((s) => s.confidenceWhenWrong),
    mismatches: scores.flatMap((s) => s.mismatches),
  };
}
