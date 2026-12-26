import { createUserSupabaseClient } from '../../core/database/supabaseClient.js';
import type { Actor } from '../../core/http/actorHandler.js';
import { addDays, dhakaDate } from '../../shared/dhakaDate.js';
import { FocusPlansService } from '../focus-plans/index.js';
import { DailyTasksRepository } from './daily-tasks.repository.js';
import { computeStreak, pickDailyQuestions, reviewDays } from './daily-tasks.rules.js';
import type { DailyTaskDto, TaskRow, TodayDto } from './daily-tasks.types.js';

type ActivePlan = Awaited<ReturnType<FocusPlansService['getActivePlan']>>;

export class DailyTasksService {
  constructor(
    private readonly plans: Pick<FocusPlansService, 'getActivePlan'> = new FocusPlansService(),
    private readonly repositoryFor = (accessToken: string) =>
      new DailyTasksRepository(createUserSupabaseClient(accessToken)),
    private readonly now = () => new Date()
  ) {}

  /** Makes today's task on the first call of the day; later calls return the same one. */
  async getToday(actor: Actor): Promise<TodayDto> {
    const repository = this.repositoryFor(actor.accessToken);
    const today = dhakaDate(this.now());
    const yesterday = addDays(today, -1);
    const [recent, finished, active] = await Promise.all([
      repository.listTasks([today, yesterday]),
      repository.listFinished(),
      this.plans.getActivePlan(actor),
    ]);

    const existing = recent.find((t) => t.task_date === today);
    const task = existing ?? (await this.createTask(repository, actor.userId, today, active));
    const missed = recent.find((t) => t.task_date === yesterday && !t.is_completed);
    const answers = await repository.listAnswers(
      [task, missed].flatMap((t) => (t ? [t.id] : []))
    );
    const withAnswers = (row: TaskRow | null | undefined): DailyTaskDto | null =>
      row ? { ...row, answers: answers.get(row.id) ?? [] } : null;

    const startsNewDay = !existing && task?.study_plan_id === active?.plan.id;
    return {
      today,
      task: withAnswers(task),
      missed: withAnswers(missed),
      streak: computeStreak(finished, today),
      plan: active
        ? {
            id: active.plan.id,
            title: active.plan.title,
            day: active.days_used + (startsNewDay ? 1 : 0),
            total_days: active.plan.total_days,
          }
        : null,
    };
  }

  private async createTask(
    repository: DailyTasksRepository,
    userId: string,
    today: string,
    active: ActivePlan
  ): Promise<TaskRow | null> {
    const plan = active?.plan ?? null;
    const filter = plan?.filter_config ?? null;
    const goal = await repository.getGoal(userId);
    const [weights, pool, due] = await Promise.all([
      !plan && goal.target_exam ? repository.getSyllabusWeights(goal.target_exam) : null,
      repository.listPool(filter),
      repository.listDueMistakes(reviewDays(today), filter),
    ]);
    const questionIds = pickDailyQuestions({
      goal: plan?.questions_per_day ?? goal.daily_goal,
      due,
      pool,
      weights,
      allowRecent: plan?.allow_repeats ?? true,
      now: this.now(),
    });
    if (questionIds.length === 0) return null;
    return repository.createTask(userId, today, questionIds, plan?.id ?? null);
  }
}
