import { describe, expect, it } from 'vitest';
import type { NoteBlock, NoteBlockType } from '@/features/articles/types/articles.types';
import { readBackendError } from '@/lib/backendQuery';
import { describeExam } from '@/lib/examNames';
import type { ImportDetail } from '../types/imports.types';
import { BLOCK_META, blockToText, createBlock, textToBlock } from './noteText';
import { findFileProblem, fitSize, pagePath, turnRight } from './pageImages';
import { countReview, findPublishBlocker, isReading } from './reviewRules';

describe('editing note blocks as text', () => {
  const blocks: NoteBlock[] = [
    ...(Object.keys(BLOCK_META) as NoteBlockType[]).map(createBlock),
    {
      type: 'timeline',
      title: 'ঘটনাক্রম',
      check_note: 'তারিখ মেলান',
      items: [
        { when: '১৭৮৯', title: 'বাস্তিল দুর্গের পতন', detail: 'বিপ্লবের সূচনা' },
        { when: '১৭৯৯', title: 'সমাপ্তি', detail: null },
      ],
    },
    { type: 'quote', text: 'Give me a good mother', by: 'নেপোলিয়ন', check_note: null },
  ];

  it.each(blocks.map((block) => [block.type, block] as const))(
    'gives back the same %s block when nothing was changed',
    (_type, block) => {
      expect(textToBlock(block, blockToText(block))).toEqual({ block });
    }
  );

  it('keeps the rest of a line together when the answer itself contains a bar', () => {
    const result = textToBlock(createBlock('facts'), 'নকশাকার | বারথোল্ডি | আইফেল\n\n');
    expect(result).toMatchObject({
      block: { items: [{ label: 'নকশাকার', value: 'বারথোল্ডি | আইফেল' }] },
    });
  });

  it.each([
    ['facts', 'শুরু | ইংল্যান্ড\nশুধু লেবেল', /লাইন ২/],
    ['timeline', '১৭৮৯', /লাইন ১/],
    ['table', 'লেখক | গ্রন্থ\nরুশো', /লাইন ২/],
    ['table', 'লেখক | গ্রন্থ', /সারি/],
    ['bullets', '  \n ', /খালি/],
  ] as const)('says what is wrong in a broken %s block', (type, text, message) => {
    const result = textToBlock(createBlock(type), text);
    expect('error' in result ? result.error : '').toMatch(message);
  });
});

describe('page photos', () => {
  it('accepts photos only', () => {
    const file = (type: string, size = 1000) => ({ name: 'x', type, size });
    expect(findFileProblem(file('image/jpeg'))).toBeNull();
    expect(findFileProblem(file('application/pdf'))).toMatch(/JPG/);
    expect(findFileProblem(file('image/png', 30 * 1024 * 1024))).toMatch(/২৫/);
  });

  it('shrinks large photos and never enlarges small ones', () => {
    expect(fitSize(3000, 4000)).toEqual({ width: 1650, height: 2200 });
    expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 });
  });

  it('names files so that the backend accepts them', () => {
    expect(pagePath('abc', 9)).toBe('imports/abc/page-010.jpg');
    expect(turnRight(270)).toBe(0);
  });
});

describe('review progress', () => {
  const question = { needs_duplicate_review: false, correct_option: 'a' as const, topic_id: 't' };

  it('names what is missing before publishing', () => {
    expect(findPublishBlocker(question)).toBeNull();
    expect(findPublishBlocker({ ...question, correct_option: null })).toMatch(/উত্তর/);
    expect(findPublishBlocker({ ...question, topic_id: null })).toMatch(/টপিক/);
    expect(findPublishBlocker({ ...question, needs_duplicate_review: true })).toMatch(/পুরোনো/);
  });

  it('counts open work per page', () => {
    const detail = {
      sections: [
        { page_no: 1, status: 'draft' },
        { page_no: 2, status: 'approved' },
      ],
      questions: [
        { ...question, status: 'draft', source_page_no: 1 },
        { ...question, status: 'draft', source_page_no: 2, topic_id: null },
        { ...question, status: 'published', source_page_no: 2 },
      ],
      dedupe_events: [{ decision: 'same_question', source_page_no: 2 }],
    } as unknown as ImportDetail;
    expect(countReview(detail)).toEqual({
      notesLeft: 1,
      questionsLeft: 2,
      ready: 1,
      alreadyInBank: 1,
    });
    expect(countReview(detail, 2)).toEqual({
      notesLeft: 0,
      questionsLeft: 1,
      ready: 0,
      alreadyInBank: 1,
    });
  });

  it('stops refreshing while the daily quota is used up', () => {
    const now = new Date('2026-12-19T12:00:00Z');
    expect(isReading({ status: 'processing', paused_until: null }, now)).toBe(true);
    expect(isReading({ status: 'processing', paused_until: '2026-12-20T08:05:00Z' }, now)).toBe(false);
    expect(isReading({ status: 'review', paused_until: null }, now)).toBe(false);
  });
});

describe('texts shown to people', () => {
  const editions = [{ id: 'ed-45', name_bn: '৪৫তম বিসিএস' }];
  const base = { exam_id: null, exam_edition_id: null, source_label: null, year: null };

  it('names an exam by edition first, then by the printed name', () => {
    expect(describeExam({ ...base, exam_edition_id: 'ed-45', source_label: 'BCS 45' }, [], editions)).toBe(
      '৪৫তম বিসিএস'
    );
    expect(describeExam({ ...base, source_label: 'সড়ক অধিদপ্তর', year: 2010 }, [], editions)).toBe(
      'সড়ক অধিদপ্তর (২০১০)'
    );
    expect(describeExam({ ...base, source_label: 'SI 2024', year: 2024 }, [], editions)).toBe('SI 2024');
  });

  it('prefers the field message over the general one', () => {
    expect(
      readBackendError({ error: { message: 'ইনপুট ডেটা সঠিক নয়', details: { title: ['একটি নাম দিন'] } } })
    ).toBe('একটি নাম দিন');
    expect(readBackendError({ error: { message: 'নেই' } })).toBe('নেই');
    expect(readBackendError(null)).toBe('সার্ভারে সমস্যা হয়েছে।');
  });
});
