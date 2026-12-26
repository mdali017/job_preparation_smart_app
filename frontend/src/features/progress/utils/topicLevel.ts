export type TopicLevel = 'good' | 'middle' | 'weak' | 'unknown';

/** Fewer answers than this say nothing about a topic yet. */
export const MIN_ANSWERS = 5;

export function topicLevel(row: { answered: number; correct: number }): TopicLevel {
  if (row.answered < MIN_ANSWERS) return 'unknown';
  const percent = (100 * row.correct) / row.answered;
  if (percent >= 75) return 'good';
  return percent >= 50 ? 'middle' : 'weak';
}
