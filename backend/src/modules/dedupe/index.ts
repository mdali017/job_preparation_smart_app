export { createDedupeRouter } from './dedupe.routes.js';
export { DedupeRepository } from './dedupe.repository.js';
export { correctAnswerText } from './dedupe.rules.js';
export {
  createSemanticSearch,
  indexMissingQuestions,
  noSemanticIndex,
  type SemanticSearch,
} from './semanticSearch.js';
export type { ComparableQuestion, SemanticFinding, SimilarQuestion } from './dedupe.types.js';
