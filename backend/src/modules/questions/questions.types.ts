export type QuestionStatus = 'draft' | 'in_review' | 'published' | 'reported' | 'archived';
export type QuestionDifficulty = 'easy' | 'medium' | 'hard';
export type QuestionLanguage = 'bn' | 'en' | 'mixed';
export type OptionKey = 'a' | 'b' | 'c' | 'd';
export type ExplanationSource = 'manual' | 'ai' | 'imported';

export interface QuestionAppearanceInput {
  exam_id?: string | null | undefined;
  exam_edition_id?: string | null | undefined;
  year?: number | null | undefined;
  question_number?: number | null | undefined;
  source_label?: string | null | undefined;
  exam_key?: string | null | undefined;
}

export interface QuestionAppearanceDto {
  id: string;
  question_id: string;
  exam_id: string | null;
  exam_edition_id: string | null;
  year: number | null;
  question_number: number | null;
  source_label: string | null;
  exam_key: string | null;
  created_at: string;
}

export interface QuestionAuditLogDto {
  id: string;
  question_id: string;
  user_id: string | null;
  action: string;
  changed_fields: Record<string, { before: unknown; after: unknown } | unknown>;
  created_at: string;
}

export interface QuestionDto {
  id: string;
  subject_id: string | null;
  topic_id: string | null;
  passage: string | null;
  question_text: string;
  options: [string, string, string, string];
  correct_option: OptionKey | null;
  explanation: string | null;
  explanation_source: ExplanationSource;
  difficulty: QuestionDifficulty;
  language: QuestionLanguage;
  has_figure: boolean;
  figure_url: string | null;
  status: QuestionStatus;
  answer_verified: boolean;
  text_hash: string | null;
  created_by: string | null;
  verified_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface QuestionDetailDto {
  question: QuestionDto;
  appearances: QuestionAppearanceDto[];
  auditLogs: QuestionAuditLogDto[];
}

export interface QuestionListFilters {
  search?: string | undefined;
  examId?: string | undefined;
  subjectId?: string | undefined;
  topicId?: string | undefined;
  status?: QuestionStatus | undefined;
  language?: QuestionLanguage | undefined;
  answerVerified?: boolean | undefined;
  cursorCreatedAt?: string | undefined;
  cursorId?: string | undefined;
  limit?: number | undefined;
}

export interface QuestionListResponse {
  items: QuestionDto[];
  nextCursor: { createdAt: string; id: string } | null;
  totalCount: number;
}

export interface SaveQuestionInput {
  subject_id?: string | null | undefined;
  topic_id?: string | null | undefined;
  passage?: string | null | undefined;
  question_text: string;
  options: [string, string, string, string];
  correct_option?: OptionKey | null | undefined;
  explanation?: string | null | undefined;
  explanation_source?: ExplanationSource | undefined;
  difficulty?: QuestionDifficulty | undefined;
  language?: QuestionLanguage | undefined;
  status: QuestionStatus;
  answer_verified: boolean;
  appearances?: QuestionAppearanceInput[] | undefined;
}
