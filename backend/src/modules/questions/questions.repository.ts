import { createUserSupabaseClient } from '../../core/database/supabaseClient.js';
import { AppError } from '../../core/errors/AppError.js';
import type {
  QuestionAppearanceDto,
  QuestionAppearanceInput,
  QuestionAuditLogDto,
  QuestionDto,
  QuestionListFilters,
  QuestionListResponse,
  SaveQuestionInput,
} from './questions.types.js';

const QUESTION_COLUMNS =
  'id, subject_id, topic_id, passage, question_text, options, correct_option, explanation, explanation_source, difficulty, language, has_figure, figure_url, status, answer_verified, text_hash, created_by, verified_by, created_at, updated_at';

const APPEARANCE_COLUMNS =
  'id, question_id, exam_id, exam_edition_id, year, question_number, source_label, exam_key, created_at';

const AUDIT_COLUMNS = 'id, question_id, user_id, action, changed_fields, created_at';

export class QuestionsRepository {
  async listQuestions(accessToken: string, filters: QuestionListFilters): Promise<QuestionListResponse> {
    const client = createUserSupabaseClient(accessToken);
    const limit = filters.limit ?? 25;

    let examQuestionIds: string[] | null = null;
    if (filters.examId) {
      const { data: appRows, error: appErr } = await client
        .from('question_appearances')
        .select('question_id')
        .eq('exam_id', filters.examId);
      if (appErr) {
        throw new AppError(appErr.message, 400, 'BAD_REQUEST');
      }
      examQuestionIds = Array.from(new Set((appRows ?? []).map((r) => r.question_id as string)));
      if (examQuestionIds.length === 0) {
        return { items: [], nextCursor: null, totalCount: 0 };
      }
    }

    let query = client
      .from('questions')
      .select(QUESTION_COLUMNS, { count: 'exact' })
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(limit + 1);

    if (filters.search) {
      // Quoted, so that commas and brackets in the search are text and not more filters.
      const pattern = `"%${filters.search.replace(/[%_"\\]/g, '')}%"`;
      query = query.or(`question_text.ilike.${pattern},passage.ilike.${pattern}`);
    }
    if (examQuestionIds) {
      query = query.in('id', examQuestionIds);
    }
    if (filters.subjectId) {
      query = query.eq('subject_id', filters.subjectId);
    }
    if (filters.topicId) {
      query = query.eq('topic_id', filters.topicId);
    }
    if (filters.status) {
      query = query.eq('status', filters.status);
    }
    if (filters.language) {
      query = query.eq('language', filters.language);
    }
    if (filters.answerVerified !== undefined) {
      query = query.eq('answer_verified', filters.answerVerified);
    }
    if (filters.cursorCreatedAt && filters.cursorId) {
      query = query.or(
        `created_at.lt.${filters.cursorCreatedAt},and(created_at.eq.${filters.cursorCreatedAt},id.lt.${filters.cursorId})`
      );
    }

    const { data, count, error } = await query;
    if (error) {
      throw new AppError(error.message, 400, 'BAD_REQUEST');
    }

    const rows = (data ?? []) as QuestionDto[];
    const hasMore = rows.length > limit;
    const items = hasMore ? rows.slice(0, limit) : rows;
    const last = items[items.length - 1];

    return {
      items,
      nextCursor: hasMore && last ? { createdAt: last.created_at, id: last.id } : null,
      totalCount: count ?? items.length,
    };
  }

  async getQuestionById(accessToken: string, id: string): Promise<QuestionDto> {
    const client = createUserSupabaseClient(accessToken);
    const { data, error } = await client
      .from('questions')
      .select(QUESTION_COLUMNS)
      .eq('id', id)
      .single();

    if (error || !data) {
      throw new AppError('প্রশ্নটি পাওয়া যায়নি', 404, 'NOT_FOUND');
    }

    return data as QuestionDto;
  }

  async getAppearances(accessToken: string, questionId: string): Promise<QuestionAppearanceDto[]> {
    const client = createUserSupabaseClient(accessToken);
    const { data, error } = await client
      .from('question_appearances')
      .select(APPEARANCE_COLUMNS)
      .eq('question_id', questionId)
      .order('year', { ascending: false });

    if (error) {
      throw new AppError(error.message, 400, 'BAD_REQUEST');
    }

    return (data ?? []) as QuestionAppearanceDto[];
  }

  async getAuditLogs(accessToken: string, questionId: string): Promise<QuestionAuditLogDto[]> {
    const client = createUserSupabaseClient(accessToken);
    const { data, error } = await client
      .from('question_audit_log')
      .select(AUDIT_COLUMNS)
      .eq('question_id', questionId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      throw new AppError(error.message, 400, 'BAD_REQUEST');
    }

    return (data ?? []) as QuestionAuditLogDto[];
  }

  async createQuestion(
    accessToken: string,
    userId: string,
    input: SaveQuestionInput & { text_hash: string }
  ): Promise<QuestionDto> {
    const client = createUserSupabaseClient(accessToken);
    const { data, error } = await client
      .from('questions')
      .insert({
        subject_id: input.subject_id ?? null,
        topic_id: input.topic_id ?? null,
        passage: input.passage ?? null,
        question_text: input.question_text.trim(),
        options: input.options.map((o) => o.trim()),
        correct_option: input.correct_option ?? null,
        explanation: input.explanation ?? null,
        explanation_source: input.explanation_source ?? 'manual',
        difficulty: input.difficulty ?? 'medium',
        language: input.language ?? 'bn',
        status: input.status,
        answer_verified: input.answer_verified,
        text_hash: input.text_hash,
        created_by: userId,
        verified_by: input.answer_verified ? userId : null,
      })
      .select(QUESTION_COLUMNS)
      .single();

    if (error || !data) {
      throw new AppError(error?.message ?? 'প্রশ্ন সংরক্ষণ করা যায়নি', 400, 'BAD_REQUEST');
    }

    return data as QuestionDto;
  }

  async updateQuestion(
    accessToken: string,
    id: string,
    userId: string,
    input: SaveQuestionInput & { text_hash: string }
  ): Promise<QuestionDto> {
    const client = createUserSupabaseClient(accessToken);
    const { data, error } = await client
      .from('questions')
      .update({
        subject_id: input.subject_id ?? null,
        topic_id: input.topic_id ?? null,
        passage: input.passage ?? null,
        question_text: input.question_text.trim(),
        options: input.options.map((o) => o.trim()),
        correct_option: input.correct_option ?? null,
        explanation: input.explanation ?? null,
        explanation_source: input.explanation_source ?? 'manual',
        difficulty: input.difficulty ?? 'medium',
        language: input.language ?? 'bn',
        status: input.status,
        answer_verified: input.answer_verified,
        text_hash: input.text_hash,
        verified_by: input.answer_verified ? userId : null,
      })
      .eq('id', id)
      .select(QUESTION_COLUMNS)
      .single();

    if (error || !data) {
      throw new AppError(error?.message ?? 'প্রশ্ন আপডেট করা যায়নি', 400, 'BAD_REQUEST');
    }

    return data as QuestionDto;
  }

  async replaceAppearances(
    accessToken: string,
    questionId: string,
    appearances: QuestionAppearanceInput[]
  ): Promise<QuestionAppearanceDto[]> {
    const rows = appearances.map((app) => ({
      exam_id: app.exam_id ?? null,
      exam_edition_id: app.exam_edition_id ?? null,
      year: app.year ?? null,
      question_number: app.question_number ?? null,
      source_label: app.source_label ?? null,
      exam_key: app.exam_key ?? null,
    }));

    const { data, error } = await createUserSupabaseClient(accessToken)
      .rpc('replace_question_appearances', { p_question_id: questionId, p_appearances: rows })
      .select(APPEARANCE_COLUMNS);

    if (error) {
      const message =
        error.code === '23505'
          ? 'একই পরীক্ষা দুবার দেওয়া হয়েছে। একটি সরিয়ে দিন।'
          : error.message;
      throw new AppError(message, 400, 'BAD_REQUEST');
    }

    return (data ?? []) as QuestionAppearanceDto[];
  }

  async writeAuditLog(
    accessToken: string,
    entry: {
      question_id: string;
      user_id: string;
      action: string;
      changed_fields: Record<string, unknown>;
    }
  ): Promise<void> {
    const client = createUserSupabaseClient(accessToken);
    const { error } = await client.from('question_audit_log').insert(entry);
    if (error) {
      throw new AppError(error.message, 400, 'BAD_REQUEST');
    }
  }
}
