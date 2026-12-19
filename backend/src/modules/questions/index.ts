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
  OptionKey,
  QuestionAppearanceDto,
  QuestionAppearanceInput,
  QuestionAuditLogDto,
  QuestionDetailDto,
  QuestionDto,
  QuestionListFilters,
  QuestionListResponse,
  QuestionStatus,
  SaveQuestionInput,
} from './questions.types.js';
