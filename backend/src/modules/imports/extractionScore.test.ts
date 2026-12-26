import { describe, expect, it } from 'vitest';
import { addScores, scoreExtraction, textSimilarity } from './extractionScore.js';

const q = (over: object = {}) => ({
  q_no: 1,
  question_text: 'বাংলাদেশের জাতীয় ফুল কোনটি?',
  options: ['গোলাপ', 'শাপলা', 'জবা', 'বেলি'],
  correct_option: 'b' as const,
  confidence: 0.9,
  ...over,
});

describe('scoreExtraction', () => {
  it('ignores spacing, punctuation and digit script', () => {
    const score = scoreExtraction([q()], [q({ question_text: 'বাংলাদেশের  জাতীয় ফুল কোনটি' })]);
    expect(score).toMatchObject({ found: 1, exactText: 1, rightOptions: 4, rightAnswers: 1, mismatches: [] });
    expect(score.confidenceWhenRight).toEqual([0.9]);
  });

  it('lists what was read wrongly', () => {
    const score = scoreExtraction(
      [q()],
      [q({ options: ['গোলাপ', 'শাপলা', 'জবা', 'বেলী'], correct_option: 'c', confidence: 0.4 })]
    );
    expect(score).toMatchObject({ rightOptions: 3, rightAnswers: 0, confidenceWhenWrong: [0.4] });
    expect(score.mismatches.map((m) => m.field)).toEqual(['option', 'correct_option']);
  });

  it('counts a missing question and does not use one answer twice', () => {
    const score = scoreExtraction([q(), q({ q_no: 2 }), q({ q_no: 3, question_text: 'রাজধানী কোথায়?' })], [q()]);
    expect(score).toMatchObject({ expected: 3, found: 1 });
    expect(score.mismatches.filter((m) => m.field === 'missing').map((m) => m.q_no)).toEqual([2, 3]);
  });

  it('measures similarity and adds files up', () => {
    expect(textSimilarity('abcd', 'abxd')).toBe(0.75);
    expect(textSimilarity('', 'ab')).toBe(0);
    const one = scoreExtraction([q()], [q()]);
    expect(addScores([one, one])).toMatchObject({ expected: 2, found: 2, options: 8 });
  });
});
