import { describe, expect, it, vi } from 'vitest';
import type { TestsRepository } from './tests.repository.js';
import { durationSeconds, pickTestQuestions, planShares, shareByWeight } from './tests.rules.js';
import { createTestSchema, testRequestSchema } from './tests.schema.js';
import { TestsService } from './tests.service.js';

const weight = (subject_id: string, value: number) => ({ subject_id, name_bn: subject_id, weight: value });
const BCS = [weight('bn', 35), weight('en', 35), weight('gk', 50), weight('math', 15), weight('ict', 15)];
const sum = (values: Iterable<number>) => [...values].reduce((a, b) => a + b, 0);
const EXAM = '3f0f1f7e-9d53-4a53-8c5e-0d6d3f5b1a11';

describe('shareByWeight', () => {
  it('always adds up to the requested count', () => {
    for (let count = 1; count <= 200; count += 1) {
      expect(sum(shareByWeight(count, BCS).values())).toBe(count);
    }
  });

  it('follows the syllabus', () => {
    expect(Object.fromEntries(shareByWeight(150, BCS))).toEqual({ bn: 35, en: 35, gk: 50, math: 15, ict: 15 });
  });

  it('gives nothing to subjects without weight', () => {
    expect([...shareByWeight(10, [weight('a', 0), weight('b', 1)])]).toEqual([['b', 10]]);
    expect(shareByWeight(10, [weight('a', 0)]).size).toBe(0);
  });
});

describe('pickTestQuestions', () => {
  const drawn = ['bn', 'en'].flatMap((subject_id) =>
    Array.from({ length: 20 }, (_, i) => ({ question_id: `${subject_id}${i}`, subject_id }))
  );

  it('takes each share and keeps subjects together in syllabus order', () => {
    const shares = planShares(10, [weight('en', 3), weight('bn', 7)], new Map([['bn', 20], ['en', 20]]));
    const ids = pickTestQuestions(drawn, 10, shares, ['bn', 'en']);
    expect(ids.map((id) => id.slice(0, 2))).toEqual([...Array(7).fill('bn'), ...Array(3).fill('en')]);
    expect(new Set(ids).size).toBe(10);
  });

  it('draws from everything when no share is set', () => {
    expect(pickTestQuestions(drawn, 15, [], ['bn', 'en'])).toHaveLength(15);
  });
});

describe('settings', () => {
  it('gives 36 seconds per question by default', () => {
    expect(durationSeconds('auto', 100)).toBe(3600);
    expect(durationSeconds(30, 100)).toBe(1800);
    expect(durationSeconds(null, 100)).toBeNull();
    expect(durationSeconds('auto', 1)).toBe(60);
  });

  it('checks the request', () => {
    expect(() => testRequestSchema.parse({ question_count: 201 })).toThrow();
    expect(() => testRequestSchema.parse({ question_count: 10, by_syllabus: true })).toThrow();
    expect(() => testRequestSchema.parse({ question_count: 10, source: 'edition' })).toThrow();
    expect(() => createTestSchema.parse({ request: { question_count: 5 }, mode: 'exam', duration: 'auto', negative_marking: 0.3 })).toThrow();
  });
});

describe('TestsService', () => {
  const actor = { userId: 'u', accessToken: 't' };
  function setup(counts: Record<string, number>) {
    const repository = {
      getSyllabus: vi.fn(async () => [weight('bn', 1), weight('en', 1)]),
      countBySubject: vi.fn(async () => new Map(Object.entries(counts))),
      draw: vi.fn(async () =>
        Object.entries(counts).flatMap(([subject_id, n]) =>
          Array.from({ length: n }, (_, i) => ({ question_id: `${subject_id}${i}`, subject_id }))
        )
      ),
      listSubjectOrder: vi.fn(async () => ['bn', 'en']),
      listNames: vi.fn(async () => ['বিসিএস']),
      create: vi.fn(async (_test: { questionIds: string[]; durationSeconds: number | null; title: string }) => 'test-id'),
    };
    return { repository, service: new TestsService(() => repository as unknown as TestsRepository) };
  }
  const input = (over: object = {}) =>
    createTestSchema.parse({
      request: { exam_ids: [EXAM], by_syllabus: true, question_count: 20 },
      mode: 'exam',
      duration: 'auto',
      ...over,
    });

  it('shows the shortfall and starts only after the learner accepts fewer', async () => {
    const { service, repository } = setup({ bn: 30, en: 4 });
    const preview = await service.preview(actor, input().request);
    expect(preview).toMatchObject({ matching: 34, will_have: 14 });
    expect(preview.shares[1]).toMatchObject({ subject_id: 'en', wanted: 10, available: 4 });
    await expect(service.create(actor, input())).rejects.toMatchObject({ statusCode: 409 });

    await service.create(actor, input({ accept_fewer: true }));
    const made = repository.create.mock.calls[0]![0];
    expect(made.questionIds).toHaveLength(14);
    expect(made.durationSeconds).toBe(14 * 36);
    expect(made.title).toBe('বিসিএস');
  });

  it('refuses a test without questions', async () => {
    const { service } = setup({});
    await expect(service.create(actor, input({ accept_fewer: true }))).rejects.toMatchObject({ statusCode: 400 });
  });
});
