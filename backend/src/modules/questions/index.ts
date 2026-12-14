export { createQuestionsRouter } from './questions.routes.js';
export { QuestionsService } from './questions.service.js';
export {
  buildCanonicalQuestionString,
  computeQuestionChangedFields,
  computeQuestionTextHash,
  normalizeQuestionSegment,
  validateQuestionBusinessRules,
} from './questions.utils.js';
export type {
  QuestionAppearanceDto,
  QuestionAppearanceInput,
  QuestionAuditLogDto,
  QuestionDetailDto,
  QuestionDto,
  QuestionListFilters,
  QuestionListResponse,
  SaveQuestionInput,
} from './questions.types.js';
