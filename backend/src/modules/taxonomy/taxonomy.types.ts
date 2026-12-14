export interface ExamDto {
  id: string;
  slug: string;
  name_bn: string;
  name_en: string | null;
  description_bn: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface SubjectDto {
  id: string;
  slug: string;
  name_bn: string;
  name_en: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface TopicDto {
  id: string;
  subject_id: string;
  parent_id: string | null;
  name_bn: string;
  name_en: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ExamSyllabusDto {
  id: string;
  exam_id: string;
  subject_id: string;
  question_count: number;
  marks: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface TaxonomyTreeDto {
  exams: ExamDto[];
  subjects: SubjectDto[];
  topics: TopicDto[];
  syllabi: ExamSyllabusDto[];
}

export interface ExamDependencyCounts {
  questionAppearancesCount: number;
  editionsCount: number;
}

export interface SubjectDependencyCounts {
  questionsCount: number;
  topicsCount: number;
  syllabiCount: number;
}

export interface TopicDependencyCounts {
  questionsCount: number;
  childTopicsCount: number;
}

export interface CreateExamInput {
  slug?: string | undefined;
  name_bn: string;
  name_en?: string | null | undefined;
  description_bn?: string | null | undefined;
  sort_order?: number | undefined;
  is_active?: boolean | undefined;
}

export interface UpdateExamInput {
  name_bn?: string | undefined;
  name_en?: string | null | undefined;
  description_bn?: string | null | undefined;
  sort_order?: number | undefined;
  is_active?: boolean | undefined;
}

export interface CreateSubjectInput {
  slug?: string | undefined;
  name_bn: string;
  name_en?: string | null | undefined;
  sort_order?: number | undefined;
}

export interface UpdateSubjectInput {
  name_bn?: string | undefined;
  name_en?: string | null | undefined;
  sort_order?: number | undefined;
}

export interface CreateTopicInput {
  subject_id: string;
  parent_id?: string | null | undefined;
  name_bn: string;
  name_en?: string | null | undefined;
  sort_order?: number | undefined;
}

export interface UpdateTopicInput {
  name_bn?: string | undefined;
  name_en?: string | null | undefined;
  parent_id?: string | null | undefined;
  sort_order?: number | undefined;
}

export interface ReorderItemInput {
  id: string;
  sort_order: number;
}

export interface UpsertSyllabusItemInput {
  exam_id: string;
  subject_id: string;
  question_count: number;
  marks: number;
  sort_order?: number | undefined;
}
