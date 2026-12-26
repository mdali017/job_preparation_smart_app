import { createUserSupabaseClient } from '../../core/database/supabaseClient.js';
import { AppError } from '../../core/errors/AppError.js';
import type { Actor } from '../../core/http/actorHandler.js';
import { TestsRepository } from './tests.repository.js';
import { durationSeconds, pickTestQuestions, planShares } from './tests.rules.js';
import type { CreateTestInput, TestRequest } from './tests.schema.js';
import type { SubjectShare, SubjectWeight, TestFilter, TestPreviewDto } from './tests.types.js';

const SOURCE_NAME: Record<TestRequest['source'], string | null> = {
  all: null,
  edition: null,
  repeated: 'বারবার আসা প্রশ্ন',
  mistakes: 'আমার ভুল',
  unseen: 'নতুন প্রশ্ন',
};
const MAX_NAMES = 2;

const orNull = (ids: string[]) => (ids.length > 0 ? ids : null);

export class TestsService {
  constructor(
    private readonly repositoryFor = (accessToken: string) =>
      new TestsRepository(createUserSupabaseClient(accessToken))
  ) {}

  async preview(actor: Actor, request: TestRequest): Promise<TestPreviewDto> {
    const { preview } = await this.plan(this.repositoryFor(actor.accessToken), request);
    return preview;
  }

  async create(actor: Actor, input: CreateTestInput): Promise<{ id: string }> {
    const { request } = input;
    const repository = this.repositoryFor(actor.accessToken);
    const { filter, preview } = await this.plan(repository, request);
    if (preview.will_have === 0) {
      throw new AppError('এই বাছাইয়ে কোনো প্রশ্ন পাওয়া যায়নি।', 400, 'BAD_REQUEST');
    }
    if (preview.will_have < request.question_count && !input.accept_fewer) {
      throw new AppError('যত প্রশ্ন চেয়েছেন তত নেই।', 409, 'CONFLICT', preview);
    }

    const [drawn, order, title] = await Promise.all([
      repository.draw(filter),
      repository.listSubjectOrder(),
      this.buildTitle(repository, request),
    ]);
    const questionIds = pickTestQuestions(drawn, request.question_count, preview.shares, order);
    const id = await repository.create({
      title,
      mode: input.mode,
      questionIds,
      durationSeconds: durationSeconds(input.duration, questionIds.length),
      negativeMarking: input.negative_marking,
      config: request,
    });
    return { id };
  }

  private async plan(
    repository: TestsRepository,
    request: TestRequest
  ): Promise<{ filter: TestFilter; preview: TestPreviewDto }> {
    const syllabus =
      request.exam_ids.length > 0 ? await repository.getSyllabus(request.exam_ids) : [];
    const filter = this.buildFilter(request, syllabus);
    const counts = await repository.countBySubject(filter);
    const matching = [...counts.values()].reduce((sum, n) => sum + n, 0);
    const shares: SubjectShare[] = request.by_syllabus
      ? planShares(request.question_count, syllabus, counts)
      : [];
    const willHave = request.by_syllabus
      ? shares.reduce((sum, s) => sum + Math.min(s.wanted, s.available), 0)
      : Math.min(matching, request.question_count);
    return { filter, preview: { matching, will_have: willHave, shares } };
  }

  /** Chosen topics or subjects come first; without any, the exam's syllabus sets the subjects. */
  private buildFilter(request: TestRequest, syllabus: readonly SubjectWeight[]): TestFilter {
    const chosen = !request.by_syllabus && (request.subject_ids.length || request.topic_ids.length);
    return {
      subject_ids: chosen ? orNull(request.subject_ids) : orNull(syllabus.map((s) => s.subject_id)),
      topic_ids: request.by_syllabus ? null : orNull(request.topic_ids),
      source: request.source,
      edition_id: request.source === 'edition' ? request.edition_id : null,
      difficulty: request.difficulty,
    };
  }

  private async buildTitle(repository: TestsRepository, request: TestRequest): Promise<string> {
    const names =
      request.source === 'edition' && request.edition_id
        ? await repository.listNames('exam_editions', [request.edition_id])
        : !request.by_syllabus && request.topic_ids.length > 0
          ? await repository.listNames('topics', request.topic_ids)
          : !request.by_syllabus && request.subject_ids.length > 0
            ? await repository.listNames('subjects', request.subject_ids)
            : await repository.listNames('exams', request.exam_ids);
    const about =
      names.slice(0, MAX_NAMES).join(', ') + (names.length > MAX_NAMES ? ' ও আরও' : '');
    return [about || 'সব বিষয়', SOURCE_NAME[request.source]].filter(Boolean).join(': ').slice(0, 200);
  }
}
