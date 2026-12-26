import { describe, expect, it, vi } from 'vitest';
import { readBackendError } from '@/lib/backendQuery';
import { describeExam } from '@/lib/examNames';
import { randomId } from '@/lib/randomId';
import type { ImportDetail } from '../types/imports.types';
import { findFileProblem, fitSize, pagePath, turnRight } from './pageImages';
import { countReview, findPublishBlocker, isReading } from './reviewRules';

describe('page photos', () => {
  it('accepts photos and PDF files only', () => {
    const file = (type: string, size = 1000) => ({ name: 'x', type, size });
    expect(findFileProblem(file('image/jpeg'))).toBeNull();
    expect(findFileProblem(file('application/pdf'))).toBeNull();
    expect(findFileProblem(file('application/msword'))).toMatch(/JPG/);
    expect(findFileProblem(file('image/png', 30 * 1024 * 1024))).toMatch(/২৫/);
  });

  it('shrinks large photos and never enlarges small ones', () => {
    expect(fitSize(3000, 4000)).toEqual({ width: 1650, height: 2200 });
    expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 });
  });

  it('makes a valid id on a phone without https', () => {
    vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) });
    const ids = [randomId(), randomId()];
    vi.unstubAllGlobals();
    expect(ids[0]).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(ids[0]).not.toBe(ids[1]);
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
      questionsLeft: 2, examsLeft: 0,
      ready: 1,
      alreadyInBank: 1,
    });
    expect(countReview(detail, 2)).toEqual({
      notesLeft: 0,
      questionsLeft: 1, examsLeft: 0,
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
