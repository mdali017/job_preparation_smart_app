export { createTaxonomyRouter } from './taxonomy.routes.js';
export {
  TaxonomyService,
  assertCanDeleteExam,
  assertCanDeleteSubject,
  assertCanDeleteTopic,
  buildSlug,
} from './taxonomy.service.js';
export type {
  CreateExamInput,
  CreateSubjectInput,
  CreateTopicInput,
  ExamDependencyCounts,
  ExamDto,
  ExamSyllabusDto,
  ReorderItemInput,
  SubjectDependencyCounts,
  SubjectDto,
  TaxonomyTreeDto,
  TopicDependencyCounts,
  TopicDto,
  UpdateExamInput,
  UpdateSubjectInput,
  UpdateTopicInput,
  UpsertSyllabusItemInput,
} from './taxonomy.types.js';
