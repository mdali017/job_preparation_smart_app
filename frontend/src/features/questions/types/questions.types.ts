import type {
  Database,
  ExplanationSource,
  OptionKey,
  QuestionDifficulty,
  QuestionLanguage,
  QuestionStatus,
} from '@/types/database.types';
import type { ListedTopic } from '@/features/taxonomy/types/taxonomy.types';

export type QuestionRow = Database['public']['Tables']['questions']['Row'];
export type QuestionAppearanceRow = Database['public']['Tables']['question_appearances']['Row'];
export type QuestionAuditLogRow = Database['public']['Tables']['question_audit_log']['Row'];
export type ExamEditionRow = Database['public']['Tables']['exam_editions']['Row'];
export type ExamRow = Database['public']['Tables']['exams']['Row'];
export type SubjectRow = Database['public']['Tables']['subjects']['Row'];

export type { ExplanationSource, OptionKey, QuestionDifficulty, QuestionLanguage, QuestionStatus };

export interface QuestionCursor {
  createdAt: string;
  id: string;
}

export interface QuestionListFilters {
  search?: string;
  examId?: string;
  subjectId?: string;
  topicId?: string;
  status?: QuestionStatus | '';
  language?: QuestionLanguage | '';
  answerVerified?: '' | 'true' | 'false';
  cursor?: QuestionCursor | null;
}

export interface QuestionListResult {
  items: QuestionRow[];
  nextCursor: QuestionCursor | null;
  totalCount: number;
}

export interface AppearanceDraft {
  localId: string;
  exam_id: string | null;
  exam_edition_id: string | null;
  year: number | null;
  question_number: number | null;
  source_label: string | null;
  exam_key: string | null;
}

export interface SaveQuestionPayload {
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
  status: QuestionStatus;
  answer_verified: boolean;
  appearances: Array<{
    exam_id: string | null;
    exam_edition_id: string | null;
    year: number | null;
    question_number: number | null;
    source_label: string | null;
    exam_key: string | null;
  }>;
}

export interface QuestionDetailData {
  question: QuestionRow;
  appearances: QuestionAppearanceRow[];
  auditLogs: QuestionAuditLogRow[];
}

export interface QuestionMetadata {
  exams: ExamRow[];
  editions: ExamEditionRow[];
  subjects: SubjectRow[];
  topics: ListedTopic[];
}
