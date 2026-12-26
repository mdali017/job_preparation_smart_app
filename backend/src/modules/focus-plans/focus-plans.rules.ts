import { MIN_DAYS, MIN_PER_DAY } from './focus-plans.schema.js';
import type {
  PlanAvailability,
  PlanDay,
  PlanDto,
  PlanStatus,
  PlanSummary,
  PlanTopic,
} from './focus-plans.types.js';

const MIN_TOPIC_ANSWERS = 3;
const WEAK_BELOW = 60;

export function checkAvailability(
  counts: { total: number; fresh: number },
  days: number,
  perDay: number
): PlanAvailability {
  const needed = days * perDay;
  const fittingDays = Math.floor(counts.fresh / perDay);
  const fittingPerDay = Math.floor(counts.fresh / days);
  return {
    available: counts.fresh,
    total: counts.total,
    needed,
    enough: counts.fresh >= needed,
    fitting_days: fittingDays >= MIN_DAYS ? Math.min(fittingDays, days) : null,
    fitting_per_day: fittingPerDay >= MIN_PER_DAY ? Math.min(fittingPerDay, perDay) : null,
  };
}

const NEXT_STATUS: Record<PlanStatus, readonly PlanStatus[]> = {
  active: ['paused', 'cancelled'],
  paused: ['active', 'cancelled'],
  completed: [],
  cancelled: [],
};

export function canChangeStatus(from: PlanStatus, to: PlanStatus): boolean {
  return NEXT_STATUS[from].includes(to);
}

/** A plan day is a day with a task, so pausing or missing a day does not use the plan up. */
export function isPlanOver(plan: PlanDto, days: readonly PlanDay[], today: string): boolean {
  const last = days.at(-1);
  return (
    last !== undefined &&
    days.length >= plan.total_days &&
    (last.is_completed || last.task_date < today)
  );
}

const percent = (correct: number, answered: number) => Math.round((100 * correct) / answered);

export function summarizePlan(
  days: readonly PlanDay[],
  topics: readonly PlanTopic[]
): PlanSummary {
  const answered = days.reduce((sum, d) => sum + d.answered, 0);
  const correct = days.reduce((sum, d) => sum + d.correct, 0);
  const finished = days.filter((d) => d.is_completed && d.answered > 0);
  const first = finished[0];
  const last = finished.at(-1);

  return {
    average_score: answered > 0 ? percent(correct, answered) : null,
    improvement:
      first && last && first !== last
        ? percent(last.correct, last.answered) - percent(first.correct, first.answered)
        : null,
    weakest_topics: topics
      .filter((t) => t.answered >= MIN_TOPIC_ANSWERS)
      .map((t) => ({
        topic_id: t.topic_id,
        name_bn: t.name_bn,
        accuracy: percent(t.correct, t.answered),
      }))
      .filter((t) => t.accuracy < WEAK_BELOW)
      .sort((a, b) => a.accuracy - b.accuracy)
      .slice(0, 3),
  };
}
