import { describe, expect, it, vi } from 'vitest';
import { addDays, dhakaDate } from '../../shared/dhakaDate.js';
import type { PlanDto } from '../focus-plans/index.js';
import type { DailyTasksRepository } from './daily-tasks.repository.js';
import { computeStreak, pickDailyQuestions, reviewDays } from './daily-tasks.rules.js';
import { DailyTasksService } from './daily-tasks.service.js';
import type { PoolQuestion, TaskRow } from './daily-tasks.types.js';

const NOW = new Date('2026-12-25T06:00:00Z');
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString();
const pool = (subject: string, count: number, seen: string | null = null): PoolQuestion[] =>
  Array.from({ length: count }, (_, i) => ({
    question_id: `${subject}${i + 1}${seen ? '-seen' : ''}`,
    subject_id: subject,
    last_attempt_at: seen,
  }));
const pick = (over: Partial<Parameters<typeof pickDailyQuestions>[0]>) =>
  pickDailyQuestions({ goal: 10, due: [], pool: [], weights: null, allowRecent: true, now: NOW, ...over });
const count = (ids: string[], subject: string) => ids.filter((id) => id.startsWith(subject)).length;

describe('pickDailyQuestions', () => {
  it('puts due mistakes first and never asks one twice', () => {
    const ids = pick({ due: ['bn2', 'x'], pool: pool('bn', 20) });
    expect(ids.slice(0, 2)).toEqual(['bn2', 'x']);
    expect(new Set(ids).size).toBe(10);
  });

  it('shares the rest by syllabus weight', () => {
    const ids = pick({
      pool: [...pool('bn', 50), ...pool('en', 50), ...pool('gk', 50)],
      weights: new Map([['bn', 50], ['en', 30], ['gk', 20]]),
    });
    expect([count(ids, 'bn'), count(ids, 'en'), count(ids, 'gk')]).toEqual([5, 3, 2]);
  });

  it('gives the places of a short subject to the others', () => {
    const ids = pick({
      pool: [...pool('bn', 2), ...pool('en', 50)],
      weights: new Map([['bn', 90], ['en', 10]]),
    });
    expect([count(ids, 'bn'), count(ids, 'en')]).toEqual([2, 8]);
  });

  it('keeps to the subjects of the exam', () => {
    const ids = pick({ pool: [...pool('bn', 4), ...pool('law', 50)], weights: new Map([['bn', 1]]) });
    expect(ids).toHaveLength(4);
    expect(count(ids, 'law')).toBe(0);
  });

  it('uses unseen questions, then ones older than 30 days, then recent ones', () => {
    const ids = pick({
      goal: 5,
      pool: [...pool('bn', 2), ...pool('en', 2, daysAgo(40)), ...pool('gk', 3, daysAgo(5))],
    });
    expect([count(ids, 'bn'), count(ids, 'en'), count(ids, 'gk')]).toEqual([2, 2, 1]);
  });

  it('leaves recent questions out of a plan without repeats, unless nothing else is left', () => {
    const recent = pool('gk', 3, daysAgo(5));
    expect(pick({ pool: [...pool('bn', 2), ...recent], allowRecent: false })).toHaveLength(2);
    expect(pick({ pool: recent, allowRecent: false })).toHaveLength(3);
  });

  it('returns what there is when the bank is small or empty', () => {
    expect(pick({ pool: pool('bn', 4) })).toHaveLength(4);
    expect(pick({})).toEqual([]);
  });
});

describe('days in Bangladesh', () => {
  it('changes the day at midnight in Dhaka', () => {
    expect(dhakaDate(new Date('2026-12-25T17:59:00Z'))).toBe('2026-12-25');
    expect(dhakaDate(new Date('2026-12-25T18:01:00Z'))).toBe('2026-12-26');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(reviewDays('2026-12-25')).toEqual(['2026-12-24', '2026-12-22', '2026-12-18']);
  });

  const done = (day: string, at = `${day}T10:00:00Z`) => ({ task_date: day, completed_at: at });

  it('counts days in a row, with today open until it is finished', () => {
    const past = [done('2026-12-24'), done('2026-12-23')];
    expect(computeStreak(past, '2026-12-25')).toBe(2);
    expect(computeStreak([done('2026-12-25'), ...past], '2026-12-25')).toBe(3);
  });

  it('starts again after a missed day, also when that task is finished late', () => {
    expect(computeStreak([done('2026-12-23')], '2026-12-25')).toBe(0);
    const late = done('2026-12-24', '2026-12-24T18:01:00Z');
    expect(computeStreak([late, done('2026-12-23')], '2026-12-25')).toBe(0);
    const justInTime = done('2026-12-24', '2026-12-24T17:59:00Z');
    expect(computeStreak([justInTime, done('2026-12-23')], '2026-12-25')).toBe(2);
  });
});

describe('DailyTasksService', () => {
  const actor = { userId: 'u', accessToken: 't' };
  const plan = {
    id: 'plan',
    title: 'বাংলা',
    filter_config: { subject_ids: ['bn'], topic_ids: null, only_repeated: false },
    questions_per_day: 5,
    total_days: 10,
    allow_repeats: false,
  } as PlanDto;

  function setup(tasks: TaskRow[] = [], active: { plan: PlanDto; days_used: number } | null = null) {
    const rows = [...tasks];
    const repository = {
      listTasks: vi.fn(async (days: string[]) => rows.filter((t) => days.includes(t.task_date))),
      createTask: vi.fn(async (_u: string, day: string, ids: string[], planId: string | null) => {
        const row = { id: `task-${day}`, task_date: day, study_plan_id: planId, question_ids: ids, is_completed: false };
        rows.push(row);
        return row;
      }),
      listAnswers: vi.fn(async () => new Map()),
      listFinished: vi.fn(async () => []),
      getGoal: vi.fn(async () => ({ target_exam: 'bcs', daily_goal: 10 })),
      getSyllabusWeights: vi.fn(async () => new Map([['bn', 1], ['en', 1]])),
      listPool: vi.fn(async (filter: { subject_ids: string[] } | null) =>
        [...pool('bn', 30), ...pool('en', 30)].filter((q) => !filter || filter.subject_ids.includes(q.subject_id))
      ),
      listDueMistakes: vi.fn(async () => []),
    };
    const service = new DailyTasksService(
      { getActivePlan: async () => active },
      () => repository as unknown as DailyTasksRepository,
      () => NOW
    );
    return { service, repository };
  }

  it('makes one task per day however often the page is opened', async () => {
    const { service, repository } = setup();
    const first = await service.getToday(actor);
    const again = await service.getToday(actor);
    expect(first.task?.question_ids).toHaveLength(10);
    expect(again.task).toEqual(first.task);
    expect(repository.createTask).toHaveBeenCalledTimes(1);
  });

  it('draws only from the active plan and shows its day', async () => {
    const { service, repository } = setup([], { plan, days_used: 2 });
    const { task, plan: shown } = await service.getToday(actor);
    expect(task?.question_ids).toHaveLength(5);
    expect(task?.question_ids.every((id) => id.startsWith('bn'))).toBe(true);
    expect(task?.study_plan_id).toBe('plan');
    expect(shown).toMatchObject({ day: 3, total_days: 10 });
    expect(repository.listDueMistakes).toHaveBeenCalledWith(expect.any(Array), plan.filter_config);
  });

  it('brings back only an unfinished task of yesterday', async () => {
    const row = (day: string, is_completed: boolean): TaskRow => ({
      id: day, task_date: day, study_plan_id: null, question_ids: ['a'], is_completed,
    });
    const open = setup([row('2026-12-23', false), row('2026-12-24', false)]);
    expect((await open.service.getToday(actor)).missed?.id).toBe('2026-12-24');
    const finished = setup([row('2026-12-24', true)]);
    expect((await finished.service.getToday(actor)).missed).toBeNull();
  });

  it('says so when there is nothing to ask', async () => {
    const { service, repository } = setup();
    repository.listPool.mockResolvedValue([]);
    expect((await service.getToday(actor)).task).toBeNull();
    expect(repository.createTask).not.toHaveBeenCalled();
  });
});
