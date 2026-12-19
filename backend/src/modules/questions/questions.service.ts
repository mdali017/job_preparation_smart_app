import { QuestionsRepository } from './questions.repository.js';
import type {
  QuestionDetailDto,
  QuestionListFilters,
  QuestionListResponse,
  SaveQuestionInput,
} from './questions.types.js';
import {
  computeQuestionChangedFields,
  computeQuestionTextHash,
  validateQuestionBusinessRules,
} from './questions.utils.js';

export class QuestionsService {
  constructor(private readonly repository = new QuestionsRepository()) {}

  async list(accessToken: string, filters: QuestionListFilters): Promise<QuestionListResponse> {
    return this.repository.listQuestions(accessToken, filters);
  }

  async getDetail(accessToken: string, id: string): Promise<QuestionDetailDto> {
    const [question, appearances, auditLogs] = await Promise.all([
      this.repository.getQuestionById(accessToken, id),
      this.repository.getAppearances(accessToken, id),
      this.repository.getAuditLogs(accessToken, id),
    ]);

    return { question, appearances, auditLogs };
  }

  async create(
    accessToken: string,
    userId: string,
    input: SaveQuestionInput
  ): Promise<QuestionDetailDto> {
    validateQuestionBusinessRules(input);
    const text_hash = computeQuestionTextHash(input.question_text, input.options);

    const created = await this.repository.createQuestion(accessToken, userId, {
      ...input,
      text_hash,
    });

    const appearances = input.appearances
      ? await this.repository.replaceAppearances(accessToken, created.id, input.appearances)
      : [];

    await this.repository.writeAuditLog(accessToken, {
      question_id: created.id,
      user_id: userId,
      action: 'create',
      changed_fields: {
        status: created.status,
        answer_verified: created.answer_verified,
        text_hash: created.text_hash,
      },
    });

    const auditLogs = await this.repository.getAuditLogs(accessToken, created.id);
    return { question: created, appearances, auditLogs };
  }

  async update(
    accessToken: string,
    userId: string,
    id: string,
    input: SaveQuestionInput
  ): Promise<QuestionDetailDto> {
    validateQuestionBusinessRules(input);
    const previous = await this.repository.getQuestionById(accessToken, id);
    const text_hash = computeQuestionTextHash(input.question_text, input.options);

    // First, because it can reject the same exam listed twice; then nothing has changed yet.
    const appearances = input.appearances
      ? await this.repository.replaceAppearances(accessToken, id, input.appearances)
      : await this.repository.getAppearances(accessToken, id);

    const updated = await this.repository.updateQuestion(accessToken, id, userId, {
      ...input,
      text_hash,
    });

    const changedFields = computeQuestionChangedFields(previous, updated);
    const action = previous.status !== updated.status ? 'status_change' : 'update';

    await this.repository.writeAuditLog(accessToken, {
      question_id: id,
      user_id: userId,
      action,
      changed_fields: changedFields,
    });

    const auditLogs = await this.repository.getAuditLogs(accessToken, id);
    return { question: updated, appearances, auditLogs };
  }
}
