import { describe, expect, it } from 'vitest';
import { buildPracticeTree } from './practiceTree';

const taxonomy = {
  exams: [
    { id: '1', slug: 'bcs', name_bn: 'বিসিএস', subject_ids: ['bn'] },
    { id: '2', slug: 'new', name_bn: 'নতুন', subject_ids: [] },
  ],
  subjects: [
    { id: 'bn', name_bn: 'বাংলা' },
    { id: 'en', name_bn: 'ইংরেজি' },
    { id: 'math', name_bn: 'গণিত' },
  ],
  topics: [
    { id: 'grammar', subject_id: 'bn', parent_id: null, name_bn: 'ব্যাকরণ' },
    { id: 'sandhi', subject_id: 'bn', parent_id: 'grammar', name_bn: 'সন্ধি' },
    { id: 'empty', subject_id: 'bn', parent_id: null, name_bn: 'সমাস' },
    { id: 'tense', subject_id: 'en', parent_id: null, name_bn: 'Tense' },
  ],
  counts: { grammar: 2, sandhi: 3, tense: 1 },
};

describe('buildPracticeTree', () => {
  it('adds up nested topics and hides what has no question', () => {
    const [bangla, ...rest] = buildPracticeTree(taxonomy, 'bcs');
    expect(rest).toEqual([]);
    expect(bangla).toMatchObject({ id: 'bn', count: 5 });
    expect(bangla?.topics.map((t) => [t.id, t.count])).toEqual([['grammar', 5]]);
    expect(bangla?.topics[0]?.children.map((t) => [t.id, t.count])).toEqual([['sandhi', 3]]);
  });

  it('adds up what the learner has answered in the same way', () => {
    const [bangla, english] = buildPracticeTree(taxonomy, null, { grammar: 1, sandhi: 2 });
    expect([bangla?.done, bangla?.topics[0]?.done, bangla?.topics[0]?.children[0]?.done]).toEqual([
      3, 3, 2,
    ]);
    expect(english?.done).toBe(0);
  });

  it('shows every subject without an exam, or when the exam has no syllabus yet', () => {
    expect(buildPracticeTree(taxonomy, null).map((s) => s.id)).toEqual(['bn', 'en']);
    expect(buildPracticeTree(taxonomy, 'new').map((s) => s.id)).toEqual(['bn', 'en']);
  });
});
