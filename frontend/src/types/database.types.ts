import type {
  DayActivity,
  LearnerTotals,
  ProgressReport,
} from '@/features/progress/types/progress.types';
import type { TestQuestion, TestState } from '@/features/tests/types/tests.types';

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = 'learner' | 'editor' | 'admin';
export type QuestionStatus = 'draft' | 'in_review' | 'published' | 'reported' | 'archived';
export type QuestionDifficulty = 'easy' | 'medium' | 'hard';
export type QuestionLanguage = 'bn' | 'en' | 'mixed';
export type OptionKey = 'a' | 'b' | 'c' | 'd';
export type ExplanationSource = 'manual' | 'ai' | 'imported';
export type ImportStatus = 'uploaded' | 'processing' | 'review' | 'done' | 'failed';
export type ImportPageStatus = 'pending' | 'processing' | 'done' | 'failed';
export type ArticleStatus = 'draft' | 'published';
export type StudyPlanType =
  | 'one_subject'
  | 'multi_subject'
  | 'topics'
  | 'weak_topics'
  | 'repeated_only';
export type StudyPlanStatus = 'active' | 'paused' | 'completed' | 'cancelled';
export type TestMode = 'practice' | 'exam';
export type TestStatus = 'in_progress' | 'submitted' | 'expired';
export type AttemptSource = 'practice' | 'daily_task' | 'test';
export type ReportStatus = 'open' | 'resolved' | 'dismissed';
export type DedupeMatchType = 'exact' | 'semantic';
export type DedupeDecision = 'pending' | 'same_question' | 'different_question' | 'related';

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string | null;
          role: UserRole;
          target_exam: string | null;
          exam_date: string | null;
          daily_goal: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string | null;
          role?: UserRole;
          target_exam?: string | null;
          exam_date?: string | null;
          daily_goal?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string | null;
          role?: UserRole;
          target_exam?: string | null;
          exam_date?: string | null;
          daily_goal?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      exams: {
        Row: {
          id: string;
          slug: string;
          name_bn: string;
          name_en: string | null;
          description_bn: string | null;
          sort_order: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          name_bn: string;
          name_en?: string | null;
          description_bn?: string | null;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          name_bn?: string;
          name_en?: string | null;
          description_bn?: string | null;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      exam_editions: {
        Row: {
          id: string;
          exam_id: string;
          edition_number: number | null;
          name_bn: string;
          name_en: string | null;
          year: number | null;
          exam_date: string | null;
          total_marks: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          exam_id: string;
          edition_number?: number | null;
          name_bn: string;
          name_en?: string | null;
          year?: number | null;
          exam_date?: string | null;
          total_marks?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          exam_id?: string;
          edition_number?: number | null;
          name_bn?: string;
          name_en?: string | null;
          year?: number | null;
          exam_date?: string | null;
          total_marks?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      subjects: {
        Row: {
          id: string;
          slug: string;
          name_bn: string;
          name_en: string | null;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          name_bn: string;
          name_en?: string | null;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          name_bn?: string;
          name_en?: string | null;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      exam_syllabi: {
        Row: {
          id: string;
          exam_id: string;
          subject_id: string;
          question_count: number;
          marks: number;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          exam_id: string;
          subject_id: string;
          question_count?: number;
          marks?: number;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          exam_id?: string;
          subject_id?: string;
          question_count?: number;
          marks?: number;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      topics: {
        Row: {
          id: string;
          subject_id: string;
          parent_id: string | null;
          name_bn: string;
          name_en: string | null;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          subject_id: string;
          parent_id?: string | null;
          name_bn: string;
          name_en?: string | null;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          subject_id?: string;
          parent_id?: string | null;
          name_bn?: string;
          name_en?: string | null;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      questions: {
        Row: {
          id: string;
          subject_id: string | null;
          topic_id: string | null;
          passage: string | null;
          question_text: string;
          options: string[];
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
          embedding: string | null;
          source_import_id: string | null;
          source_page_no: number | null;
          source_q_no: number | null;
          confidence: number | null;
          conflict_with_question_id: string | null;
          needs_duplicate_review: boolean;
          created_by: string | null;
          verified_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          subject_id?: string | null;
          topic_id?: string | null;
          passage?: string | null;
          question_text: string;
          options: string[];
          correct_option?: OptionKey | null;
          explanation?: string | null;
          explanation_source?: ExplanationSource;
          difficulty?: QuestionDifficulty;
          language?: QuestionLanguage;
          has_figure?: boolean;
          figure_url?: string | null;
          status?: QuestionStatus;
          answer_verified?: boolean;
          text_hash?: string | null;
          embedding?: string | null;
          source_import_id?: string | null;
          source_page_no?: number | null;
          source_q_no?: number | null;
          confidence?: number | null;
          conflict_with_question_id?: string | null;
          needs_duplicate_review?: boolean;
          created_by?: string | null;
          verified_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          subject_id?: string | null;
          topic_id?: string | null;
          passage?: string | null;
          question_text?: string;
          options?: string[];
          correct_option?: OptionKey | null;
          explanation?: string | null;
          explanation_source?: ExplanationSource;
          difficulty?: QuestionDifficulty;
          language?: QuestionLanguage;
          has_figure?: boolean;
          figure_url?: string | null;
          status?: QuestionStatus;
          answer_verified?: boolean;
          text_hash?: string | null;
          embedding?: string | null;
          source_import_id?: string | null;
          source_page_no?: number | null;
          source_q_no?: number | null;
          confidence?: number | null;
          conflict_with_question_id?: string | null;
          needs_duplicate_review?: boolean;
          created_by?: string | null;
          verified_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      question_appearances: {
        Row: {
          id: string;
          question_id: string;
          exam_id: string | null;
          exam_edition_id: string | null;
          year: number | null;
          question_number: number | null;
          source_label: string | null;
          exam_key: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          question_id: string;
          exam_id?: string | null;
          exam_edition_id?: string | null;
          year?: number | null;
          question_number?: number | null;
          source_label?: string | null;
          exam_key?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          question_id?: string;
          exam_id?: string | null;
          exam_edition_id?: string | null;
          year?: number | null;
          question_number?: number | null;
          source_label?: string | null;
          exam_key?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      question_audit_log: {
        Row: {
          id: string;
          question_id: string;
          user_id: string | null;
          action: string;
          changed_fields: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          question_id: string;
          user_id?: string | null;
          action: string;
          changed_fields?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          question_id?: string;
          user_id?: string | null;
          action?: string;
          changed_fields?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
      imports: {
        Row: {
          id: string;
          exam_id: string | null;
          exam_edition_id: string | null;
          edition_number: number | null;
          year: number | null;
          total_marks: number | null;
          status: ImportStatus;
          total_pages: number;
          done_pages: number;
          failed_pages: number;
          answer_key_map: Json;
          token_usage: Json;
          source_files: Json;
          error_message: string | null;
          uploaded_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          exam_id?: string | null;
          exam_edition_id?: string | null;
          edition_number?: number | null;
          year?: number | null;
          total_marks?: number | null;
          status?: ImportStatus;
          total_pages?: number;
          done_pages?: number;
          failed_pages?: number;
          answer_key_map?: Json;
          token_usage?: Json;
          source_files?: Json;
          error_message?: string | null;
          uploaded_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          exam_id?: string | null;
          exam_edition_id?: string | null;
          edition_number?: number | null;
          year?: number | null;
          total_marks?: number | null;
          status?: ImportStatus;
          total_pages?: number;
          done_pages?: number;
          failed_pages?: number;
          answer_key_map?: Json;
          token_usage?: Json;
          source_files?: Json;
          error_message?: string | null;
          uploaded_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      import_pages: {
        Row: {
          id: string;
          import_id: string;
          page_no: number;
          image_path: string;
          page_type: string | null;
          status: ImportPageStatus;
          retry_count: number;
          raw_output: Json | null;
          error_message: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          import_id: string;
          page_no: number;
          image_path: string;
          page_type?: string | null;
          status?: ImportPageStatus;
          retry_count?: number;
          raw_output?: Json | null;
          error_message?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          import_id?: string;
          page_no?: number;
          image_path?: string;
          page_type?: string | null;
          status?: ImportPageStatus;
          retry_count?: number;
          raw_output?: Json | null;
          error_message?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      articles: {
        Row: {
          id: string;
          topic_id: string;
          one_line_summary: string;
          body: string;
          blocks: Json;
          importance: number;
          status: ArticleStatus;
          created_by: string | null;
          published_by: string | null;
          published_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          topic_id: string;
          one_line_summary: string;
          body: string;
          blocks?: Json;
          importance?: number;
          status?: ArticleStatus;
          created_by?: string | null;
          published_by?: string | null;
          published_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          topic_id?: string;
          one_line_summary?: string;
          body?: string;
          blocks?: Json;
          importance?: number;
          status?: ArticleStatus;
          created_by?: string | null;
          published_by?: string | null;
          published_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      study_plans: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          plan_type: StudyPlanType;
          filter_config: Json;
          total_days: number;
          questions_per_day: number;
          allow_repeats: boolean;
          status: StudyPlanStatus;
          started_at: string;
          ends_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          plan_type: StudyPlanType;
          filter_config?: Json;
          total_days: number;
          questions_per_day: number;
          allow_repeats?: boolean;
          status?: StudyPlanStatus;
          started_at?: string;
          ends_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          plan_type?: StudyPlanType;
          filter_config?: Json;
          total_days?: number;
          questions_per_day?: number;
          allow_repeats?: boolean;
          status?: StudyPlanStatus;
          started_at?: string;
          ends_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      daily_tasks: {
        Row: {
          id: string;
          user_id: string;
          task_date: string;
          study_plan_id: string | null;
          question_ids: string[];
          completed_count: number;
          is_completed: boolean;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          task_date: string;
          study_plan_id?: string | null;
          question_ids?: string[];
          completed_count?: number;
          is_completed?: boolean;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          task_date?: string;
          study_plan_id?: string | null;
          question_ids?: string[];
          completed_count?: number;
          is_completed?: boolean;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      tests: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          mode: TestMode;
          status: TestStatus;
          config: Json;
          total_questions: number;
          duration_seconds: number | null;
          negative_marking: number;
          tab_switch_count: number;
          started_at: string;
          ends_at: string | null;
          submitted_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          mode?: TestMode;
          status?: TestStatus;
          config?: Json;
          total_questions: number;
          duration_seconds?: number | null;
          negative_marking?: number;
          tab_switch_count?: number;
          started_at?: string;
          ends_at?: string | null;
          submitted_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          mode?: TestMode;
          status?: TestStatus;
          config?: Json;
          total_questions?: number;
          duration_seconds?: number | null;
          negative_marking?: number;
          tab_switch_count?: number;
          started_at?: string;
          ends_at?: string | null;
          submitted_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      test_questions: {
        Row: {
          id: string;
          test_id: string;
          question_id: string;
          order_no: number;
          subject_id: string | null;
          topic_id: string | null;
          question_snapshot: Json;
          selected_option: OptionKey | null;
          is_marked_for_review: boolean;
          answered_at: string | null;
          client_updated_at: string | null;
        };
        Insert: {
          id?: string;
          test_id: string;
          question_id: string;
          order_no: number;
          subject_id?: string | null;
          topic_id?: string | null;
          question_snapshot: Json;
          selected_option?: OptionKey | null;
          is_marked_for_review?: boolean;
          answered_at?: string | null;
          client_updated_at?: string | null;
        };
        Update: {
          id?: string;
          test_id?: string;
          question_id?: string;
          order_no?: number;
          subject_id?: string | null;
          topic_id?: string | null;
          question_snapshot?: Json;
          selected_option?: OptionKey | null;
          is_marked_for_review?: boolean;
          answered_at?: string | null;
          client_updated_at?: string | null;
        };
        Relationships: [];
      };
      attempts: {
        Row: {
          id: string;
          user_id: string;
          question_id: string;
          selected_option: OptionKey;
          is_correct: boolean;
          time_ms: number | null;
          source: AttemptSource;
          source_ref_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          question_id: string;
          selected_option: OptionKey;
          is_correct: boolean;
          time_ms?: number | null;
          source: AttemptSource;
          source_ref_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          question_id?: string;
          selected_option?: OptionKey;
          is_correct?: boolean;
          time_ms?: number | null;
          source?: AttemptSource;
          source_ref_id?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      reports: {
        Row: {
          id: string;
          question_id: string;
          user_id: string;
          reason: string;
          note: string | null;
          status: ReportStatus;
          resolved_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          question_id: string;
          user_id: string;
          reason: string;
          note?: string | null;
          status?: ReportStatus;
          resolved_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          question_id?: string;
          user_id?: string;
          reason?: string;
          note?: string | null;
          status?: ReportStatus;
          resolved_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      bookmarks: {
        Row: {
          id: string;
          user_id: string;
          question_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          question_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          question_id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      article_bookmarks: {
        Row: { id: string; user_id: string; article_id: string; created_at: string };
        Insert: { id?: string; user_id: string; article_id: string; created_at?: string };
        Update: { id?: string; user_id?: string; article_id?: string; created_at?: string };
        Relationships: [];
      };
      feedback: {
        Row: {
          id: string;
          user_id: string | null;
          page_url: string;
          message: string;
          created_at: string;
        };
        Insert: { id?: string; user_id: string; page_url: string; message: string };
        Update: { page_url?: string; message?: string };
        Relationships: [];
      };
      /** Written by the server only. */
      test_results: {
        Row: { id: string; test_id: string; user_id: string; final_score: number; created_at: string };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [];
      };
      question_relations: {
        Row: {
          id: string;
          question_id: string;
          related_id: string;
          similarity: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          question_id: string;
          related_id: string;
          similarity?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          question_id?: string;
          related_id?: string;
          similarity?: number;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      question_repeat_counts: {
        Row: {
          question_id: string;
          repeat_count: number;
        };
        Relationships: [];
      };
      learner_question_prompts: {
        Row: {
          id: string;
          subject_id: string | null;
          topic_id: string | null;
          passage: string | null;
          question_text: string;
          options: string[];
          difficulty: QuestionDifficulty;
          language: QuestionLanguage;
          has_figure: boolean;
          figure_url: string | null;
          created_at: string;
        };
        Relationships: [];
      };
    };
    Functions: {
      create_mistakes_test: { Args: { p_test_id: string }; Returns: string };
      get_test_state: { Args: { p_test_id: string }; Returns: TestState };
      get_test_questions: {
        Args: { p_test_id: string; p_numbers: number[] };
        Returns: TestQuestion[];
      };
      save_test_answers: {
        Args: { p_test_id: string; p_answers: Json; p_tab_switches?: number | null };
        Returns: { over: boolean; server_now: string };
      };
      submit_test: { Args: { p_test_id: string }; Returns: undefined };
      progress_report: { Args: Record<string, never>; Returns: ProgressReport };
      learner_totals: { Args: Record<string, never>; Returns: LearnerTotals };
      daily_activity: { Args: Record<string, never>; Returns: DayActivity[] };
      topic_coverage: {
        Args: Record<string, never>;
        Returns: { topic_id: string; answered: number }[];
      };
      practice_counts: {
        Args: Record<string, never>;
        Returns: { topic_id: string; question_count: number }[];
      };
      list_practice_questions: {
        Args: {
          p_topic_id: string;
          p_filter?: string;
          p_after_created_at?: string | null;
          p_after_id?: string | null;
          p_limit?: number;
        };
        Returns: {
          id: string;
          passage: string | null;
          question_text: string;
          options: string[];
          has_figure: boolean;
          figure_url: string | null;
          created_at: string;
        }[];
      };
      replace_question_appearances: {
        Args: { p_question_id: string; p_appearances: Json };
        Returns: Database['public']['Tables']['question_appearances']['Row'][];
      };
      submit_practice_answer: {
        Args: {
          p_question_id: string;
          p_selected_option: OptionKey;
          p_time_ms?: number | null;
          p_source?: AttemptSource;
          p_source_ref_id?: string | null;
        };
        Returns: {
          attempt_id: string;
          is_correct: boolean;
          correct_option: OptionKey;
          explanation: string | null;
          explanation_source: ExplanationSource;
        }[];
      };
    };
    Enums: {
      user_role: UserRole;
      question_status: QuestionStatus;
      question_difficulty: QuestionDifficulty;
      question_language: QuestionLanguage;
      option_key: OptionKey;
      explanation_source: ExplanationSource;
      import_status: ImportStatus;
      import_page_status: ImportPageStatus;
      article_status: ArticleStatus;
      study_plan_type: StudyPlanType;
      study_plan_status: StudyPlanStatus;
      test_mode: TestMode;
      test_status: TestStatus;
      attempt_source: AttemptSource;
      report_status: ReportStatus;
      dedupe_match_type: DedupeMatchType;
      dedupe_decision: DedupeDecision;
    };
  };
}
