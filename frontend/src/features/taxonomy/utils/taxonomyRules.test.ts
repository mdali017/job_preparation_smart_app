import { describe, expect, it } from 'vitest';
import type { TopicRow } from '../types/taxonomy.types';
import {
  buildTopicTree,
  getDeleteExamBlockReason,
  getDeleteSubjectBlockReason,
  getDeleteTopicBlockReason,
  indentedTopicName,
  listTopicsAsTree,
  swapSortOrderPair,
  validateTaxonomyBanglaName,
} from './taxonomyRules';

describe('taxonomy delete-blocking rules', () => {
  it('blocks deleting a topic that has questions attached with a Bangla message', () => {
    const reason = getDeleteTopicBlockReason({ questionsCount: 4, childTopicsCount: 0 });
    expect(reason).toContain('৪'.replace('৪', '4'));
    expect(reason).toContain('প্রশ্ন যুক্ত আছে');
  });

  it('blocks deleting a topic that has child subtopics', () => {
    const reason = getDeleteTopicBlockReason({ questionsCount: 0, childTopicsCount: 2 });
    expect(reason).toContain('সাবটপিক আছে');
  });

  it('allows deleting an empty topic with no questions or subtopics', () => {
    expect(getDeleteTopicBlockReason({ questionsCount: 0, childTopicsCount: 0 })).toBeNull();
  });

  it('blocks deleting a subject with attached questions, topics, or syllabi', () => {
    expect(
      getDeleteSubjectBlockReason({ questionsCount: 2, topicsCount: 0, syllabiCount: 0 })
    ).toContain('প্রশ্ন যুক্ত আছে');
    expect(
      getDeleteSubjectBlockReason({ questionsCount: 0, topicsCount: 3, syllabiCount: 0 })
    ).toContain('টপিক আছে');
    expect(
      getDeleteSubjectBlockReason({ questionsCount: 0, topicsCount: 0, syllabiCount: 1 })
    ).toContain('সিলেবাসে যুক্ত আছে');
    expect(
      getDeleteSubjectBlockReason({ questionsCount: 0, topicsCount: 0, syllabiCount: 0 })
    ).toBeNull();
  });

  it('blocks deleting an exam with question appearances or editions', () => {
    expect(
      getDeleteExamBlockReason({ questionAppearancesCount: 5, editionsCount: 0 })
    ).toContain('প্রশ্ন যুক্ত আছে');
    expect(
      getDeleteExamBlockReason({ questionAppearancesCount: 0, editionsCount: 1 })
    ).toContain('সংস্করণ');
    expect(
      getDeleteExamBlockReason({ questionAppearancesCount: 0, editionsCount: 0 })
    ).toBeNull();
  });
});

describe('taxonomy tree, naming, and reorder helpers', () => {
  it('requires Bangla name and rejects blank strings', () => {
    expect(validateTaxonomyBanglaName('   ')).toBe('বাংলা নাম অবশ্যই দিতে হবে।');
    expect(validateTaxonomyBanglaName('সন্ধি')).toBeNull();
  });

  it('builds nested topic -> subtopic tree ordered by sort_order', () => {
    const topics: TopicRow[] = [
      {
        id: 't2',
        subject_id: 's1',
        parent_id: 't1',
        name_bn: 'স্বরসন্ধি',
        name_en: 'Vowel Sandhi',
        sort_order: 1,
        created_at: '',
        updated_at: '',
      },
      {
        id: 't1',
        subject_id: 's1',
        parent_id: null,
        name_bn: 'সন্ধি',
        name_en: 'Sandhi',
        sort_order: 1,
        created_at: '',
        updated_at: '',
      },
      {
        id: 't3',
        subject_id: 's2',
        parent_id: null,
        name_bn: 'Parts of Speech',
        name_en: 'Parts of Speech',
        sort_order: 1,
        created_at: '',
        updated_at: '',
      },
    ];

    const tree = buildTopicTree(topics, 's1');
    expect(tree).toHaveLength(1);
    expect(tree[0]?.name_bn).toBe('সন্ধি');
    expect(tree[0]?.children).toHaveLength(1);
    expect(tree[0]?.children[0]?.name_bn).toBe('স্বরসন্ধি');
  });

  it('lists every topic right below its parent', () => {
    const topic = (id: string, parent_id: string | null, sort_order: number): TopicRow => ({
      id,
      subject_id: id.startsWith('m') ? 'math' : 'bangla',
      parent_id,
      name_bn: id,
      name_en: null,
      sort_order,
      created_at: '',
      updated_at: '',
    });
    const listed = listTopicsAsTree([
      topic('grammar', null, 1),
      topic('m-algebra', null, 1),
      topic('poems', 'literature', 1),
      topic('sandhi', 'grammar', 1),
      topic('literature', null, 2),
      topic('samas', 'grammar', 2),
    ]);
    expect(listed.map(indentedTopicName)).toEqual([
      'grammar',
      '\u2003sandhi',
      '\u2003samas',
      'literature',
      '\u2003poems',
      'm-algebra',
    ]);
  });

  it('swaps sort_order cleanly when moving items up or down', () => {
    const items = [
      { id: 'a', sort_order: 1 },
      { id: 'b', sort_order: 2 },
    ];
    expect(swapSortOrderPair(items, 0, 'up')).toBeNull();
    expect(swapSortOrderPair(items, 0, 'down')).toEqual([
      { id: 'a', sort_order: 2 },
      { id: 'b', sort_order: 1 },
    ]);
  });
});
