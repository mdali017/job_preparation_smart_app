import { describe, expect, it, vi } from 'vitest';
import type { FocusPlansRepository } from './focus-plans.repository.js';
import { canChangeStatus, checkAvailability, isPlanOver, summarizePlan } from './focus-plans.rules.js';
import { createPlanSchema } from './focus-plans.schema.js';
import { FocusPlansService } from './focus-plans.service.js';
import type { PlanDay, PlanDto } from './focus-plans.types.js';

const SUBJECT = '3f0f1f7e-9d53-4a53-8c5e-0d6d3f5b1a11';
const request = (over: object = {}) =>
  createPlanSchema.parse({
    plan_type: 'one_subject',
    subject_ids: [SUBJECT],
    total_days: 10,
    questions_per_day: 10,
    ...over,
  });
const day = (task_date: string, over: Partial<PlanDay> = {}): PlanDay => ({
  task_date, question_count: 10, answered: 10, correct: 5, is_completed: true, ...over,
});

describe('checkAvailability', () => {
  it('compares days times questions with what is available', () => {
    expect(checkAvailability({ total: 120, fresh: 100 }, 10, 10)).toMatchObject({ needed: 100, enough: true });
  });

  it('offers the values that would fit', () => {
    expect(checkAvailability({ total: 60, fresh: 50 }, 10, 10)).toMatchObject({
      enough: false, fitting_days: 5, fitting_per_day: 5,
    });
    expect(checkAvailability({ total: 20, fresh: 20 }, 10, 10)).toMatchObject({
      fitting_days: null, fitting_per_day: null,
    });
  });
});

describe('plan rules', () => {
  const plan = { total_days: 2, status: 'active' } as PlanDto;

  it('is over after its last day is finished or gone', () => {
    const open = day('2026-12-25', { is_completed: false });
    expect(isPlanOver(plan, [day('2026-12-24')], '2026-12-25')).toBe(false);
    expect(isPlanOver(plan, [day('2026-12-24'), open], '2026-12-25')).toBe(false);
    expect(isPlanOver(plan, [day('2026-12-24'), open], '2026-12-26')).toBe(true);
    expect(isPlanOver(plan, [day('2026-12-24'), day('2026-12-25')], '2026-12-25')).toBe(true);
  });

  it('does not reopen a finished plan', () => {
    expect(canChangeStatus('active', 'paused')).toBe(true);
    expect(canChangeStatus('paused', 'active')).toBe(true);
    expect(canChangeStatus('completed', 'active')).toBe(false);
    expect(canChangeStatus('cancelled', 'active')).toBe(false);
  });

  it('sums up score, improvement and weak topics', () => {
    const topic = (topic_id: string, answered: number, correct: number) => ({ topic_id, name_bn: topic_id, answered, correct });
    const summary = summarizePlan(
      [day('a', { correct: 4 }), day('b', { correct: 8 }), day('c', { answered: 0, correct: 0, is_completed: false })],
      [topic('weak', 10, 2), topic('good', 10, 9), topic('few', 2, 0)]
    );
    expect(summary).toEqual({
      average_score: 60,
      improvement: 40,
      weakest_topics: [{ topic_id: 'weak', name_bn: 'weak', accuracy: 20 }],
    });
    expect(summarizePlan([], [])).toMatchObject({ average_score: null, improvement: null });
  });

  it('checks the selection of each type', () => {
    expect(() => request({ subject_ids: [] })).toThrow();
    expect(() => request({ plan_type: 'multi_subject' })).toThrow();
    expect(() => request({ plan_type: 'topics' })).toThrow();
    expect(() => request({ total_days: 2 })).toThrow();
    expect(request({ plan_type: 'repeated_only', subject_ids: [] }).allow_repeats).toBe(false);
  });
});

describe('FocusPlansService.create', () => {
  const actor = { userId: 'u', accessToken: 't' };
  function setup(counts: { total: number; fresh: number }) {
    const repository = {
      countQuestions: vi.fn(async () => counts),
      listNames: vi.fn(async () => ['বাংলা']),
      listWeakTopics: vi.fn(async () => [] as unknown[]),
      create: vi.fn(async (_user: string, values: object) => ({ id: 'plan', ...values })),
    };
    const service = new FocusPlansService(() => repository as unknown as FocusPlansRepository);
    return { service, repository };
  }

  it('stores the filter and a readable title', async () => {
    const { service, repository } = setup({ total: 200, fresh: 200 });
    await service.create(actor, request());
    expect(repository.create).toHaveBeenCalledWith('u', expect.objectContaining({
      title: 'বাংলা',
      filter_config: { subject_ids: [SUBJECT], topic_ids: null, only_repeated: false },
    }));
  });

  it('refuses a plan that is too long until repeats are allowed', async () => {
    const { service, repository } = setup({ total: 20, fresh: 20 });
    await expect(service.create(actor, request())).rejects.toMatchObject({ statusCode: 409 });
    await service.create(actor, request({ allow_repeats: true }));
    expect(repository.create).toHaveBeenCalledTimes(1);
  });

  it('refuses a plan without any question or weak topic', async () => {
    const { service } = setup({ total: 0, fresh: 0 });
    await expect(service.create(actor, request({ allow_repeats: true }))).rejects.toMatchObject({ statusCode: 400 });
    await expect(
      service.create(actor, request({ plan_type: 'weak_topics', subject_ids: [] }))
    ).rejects.toMatchObject({ statusCode: 400 });
  });
});
