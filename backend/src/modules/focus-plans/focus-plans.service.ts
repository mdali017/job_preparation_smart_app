import { createUserSupabaseClient } from '../../core/database/supabaseClient.js';
import { AppError } from '../../core/errors/AppError.js';
import type { Actor } from '../../core/http/actorHandler.js';
import { dhakaDate } from '../../shared/dhakaDate.js';
import { FocusPlansRepository } from './focus-plans.repository.js';
import {
  canChangeStatus,
  checkAvailability,
  isPlanOver,
  summarizePlan,
} from './focus-plans.rules.js';
import type { CreatePlanInput, PlanRequest } from './focus-plans.schema.js';
import type {
  PlanAvailability,
  PlanDay,
  PlanDetailDto,
  PlanDto,
  PlanFilter,
  WeakTopic,
} from './focus-plans.types.js';

const MAX_NAMES_IN_TITLE = 3;

export class FocusPlansService {
  constructor(
    private readonly repositoryFor = (accessToken: string) =>
      new FocusPlansRepository(createUserSupabaseClient(accessToken)),
    private readonly now = () => new Date()
  ) {}

  list(actor: Actor): Promise<PlanDto[]> {
    return this.repositoryFor(actor.accessToken).list();
  }

  listWeakTopics(actor: Actor): Promise<WeakTopic[]> {
    return this.repositoryFor(actor.accessToken).listWeakTopics();
  }

  async checkAvailability(actor: Actor, input: PlanRequest): Promise<PlanAvailability> {
    const repository = this.repositoryFor(actor.accessToken);
    const filter = await this.buildFilter(repository, input);
    return checkAvailability(
      await repository.countQuestions(filter),
      input.total_days,
      input.questions_per_day
    );
  }

  async create(actor: Actor, input: CreatePlanInput): Promise<PlanDto> {
    const repository = this.repositoryFor(actor.accessToken);
    const filter = await this.buildFilter(repository, input);
    const availability = checkAvailability(
      await repository.countQuestions(filter),
      input.total_days,
      input.questions_per_day
    );
    if (availability.total === 0) {
      throw new AppError('এই বাছাইয়ে এখনো কোনো প্রশ্ন নেই।', 400, 'BAD_REQUEST');
    }
    if (!availability.enough && !input.allow_repeats) {
      throw new AppError(
        'এত দিনের জন্য যথেষ্ট নতুন প্রশ্ন নেই। দিন বা প্রশ্ন কমান, অথবা আগের প্রশ্ন আবার আসতে দিন।',
        409,
        'CONFLICT',
        availability
      );
    }
    return repository.create(actor.userId, {
      title: await this.buildTitle(repository, input),
      plan_type: input.plan_type,
      filter_config: filter,
      total_days: input.total_days,
      questions_per_day: input.questions_per_day,
      allow_repeats: input.allow_repeats,
    });
  }

  /** Weak topics are fixed when the plan starts, so the plan does not change on the way. */
  private async buildFilter(
    repository: FocusPlansRepository,
    input: PlanRequest
  ): Promise<PlanFilter> {
    const filter: PlanFilter = { subject_ids: null, topic_ids: null, only_repeated: false };
    switch (input.plan_type) {
      case 'one_subject':
      case 'multi_subject':
        return { ...filter, subject_ids: input.subject_ids };
      case 'topics':
        return { ...filter, topic_ids: input.topic_ids };
      case 'repeated_only':
        return { ...filter, only_repeated: true };
      case 'weak_topics': {
        const weak = await repository.listWeakTopics();
        if (weak.length === 0) {
          throw new AppError(
            'এখনো কোনো দুর্বল টপিক পাওয়া যায়নি। একটি টপিকে অন্তত ৫টি উত্তর দিলে হিসাব হবে।',
            400,
            'BAD_REQUEST'
          );
        }
        return { ...filter, topic_ids: weak.map((t) => t.topic_id) };
      }
    }
  }

  private async buildTitle(repository: FocusPlansRepository, input: PlanRequest): Promise<string> {
    if (input.plan_type === 'weak_topics') return 'আমার দুর্বল টপিক';
    if (input.plan_type === 'repeated_only') return 'বারবার আসা প্রশ্ন';
    const names =
      input.plan_type === 'topics'
        ? await repository.listNames('topics', input.topic_ids)
        : await repository.listNames('subjects', input.subject_ids);
    const shown = names.slice(0, MAX_NAMES_IN_TITLE).join(', ');
    return names.length > MAX_NAMES_IN_TITLE ? `${shown} ও আরও` : shown;
  }

  async changeStatus(
    actor: Actor,
    planId: string,
    status: 'active' | 'paused' | 'cancelled'
  ): Promise<PlanDto> {
    const repository = this.repositoryFor(actor.accessToken);
    const plan = await repository.get(planId);
    if (!canChangeStatus(plan.status, status)) {
      throw new AppError('প্ল্যানটি এখন আর এভাবে বদলানো যাবে না।', 409, 'CONFLICT');
    }
    await repository.setStatus(planId, plan.status, status);
    return repository.get(planId);
  }

  async getDetail(actor: Actor, planId: string): Promise<PlanDetailDto> {
    const repository = this.repositoryFor(actor.accessToken);
    const [plan, days, topics] = await Promise.all([
      repository.get(planId),
      repository.listDays(planId),
      repository.listTopics(planId),
    ]);
    const over = await this.finishIfOver(repository, plan, days);
    return {
      plan: over ? { ...plan, status: 'completed' } : plan,
      days,
      summary: summarizePlan(days, topics),
    };
  }

  /** The plan today's task must follow, with the number of days it has used so far. */
  async getActivePlan(actor: Actor): Promise<{ plan: PlanDto; days_used: number } | null> {
    const repository = this.repositoryFor(actor.accessToken);
    const plan = await repository.findActive();
    if (!plan) return null;
    const days = await repository.listDays(plan.id);
    if (await this.finishIfOver(repository, plan, days)) return null;
    return { plan, days_used: days.length };
  }

  private async finishIfOver(
    repository: FocusPlansRepository,
    plan: PlanDto,
    days: readonly PlanDay[]
  ): Promise<boolean> {
    if (plan.status !== 'active' || !isPlanOver(plan, days, dhakaDate(this.now()))) return false;
    await repository.setStatus(plan.id, 'active', 'completed');
    return true;
  }
}
