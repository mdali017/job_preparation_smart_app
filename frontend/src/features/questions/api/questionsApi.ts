import { baseApi } from '@/store/baseApi';
import { createClient } from '@/lib/supabase/client';
import type { Json } from '@/types/database.types';
import type {
  QuestionDetailData,
  QuestionListFilters,
  QuestionListResult,
  QuestionMetadata,
  QuestionRow,
  SaveQuestionPayload,
} from '../types/questions.types';
import {
  computeQuestionAuditDiff,
  computeQuestionTextHash,
  validateQuestionForSave,
} from '../utils/questionRules';

const QUESTION_COLUMNS =
  'id, subject_id, topic_id, passage, question_text, options, correct_option, explanation, explanation_source, difficulty, language, has_figure, figure_url, status, answer_verified, text_hash, source_import_id, source_page_no, source_q_no, confidence, conflict_with_question_id, needs_duplicate_review, created_by, verified_by, created_at, updated_at';

const PAGE_SIZE = 25;

export const questionsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getQuestionMetadata: builder.query<QuestionMetadata, void>({
      async queryFn() {
        try {
          const supabase = createClient();
          const [examsRes, editionsRes, subjectsRes, topicsRes] = await Promise.all([
            supabase
              .from('exams')
              .select('id, slug, name_bn, name_en, description_bn, sort_order, is_active, created_at, updated_at')
              .order('sort_order', { ascending: true }),
            supabase
              .from('exam_editions')
              .select('id, exam_id, edition_number, name_bn, name_en, year, exam_date, total_marks, created_at, updated_at')
              .order('year', { ascending: false }),
            supabase
              .from('subjects')
              .select('id, slug, name_bn, name_en, sort_order, created_at, updated_at')
              .order('sort_order', { ascending: true }),
            supabase
              .from('topics')
              .select('id, subject_id, parent_id, name_bn, name_en, sort_order, created_at, updated_at')
              .order('sort_order', { ascending: true }),
          ]);

          const err = examsRes.error || editionsRes.error || subjectsRes.error || topicsRes.error;
          if (err) {
            return { error: { status: 400, data: err.message } };
          }

          return {
            data: {
              exams: examsRes.data ?? [],
              editions: editionsRes.data ?? [],
              subjects: subjectsRes.data ?? [],
              topics: topicsRes.data ?? [],
            },
          };
        } catch (error) {
          return {
            error: {
              status: 500,
              data: error instanceof Error ? error.message : 'মেটাডেটা লোড করা যায়নি',
            },
          };
        }
      },
      providesTags: ['Taxonomy'],
    }),

    getQuestionsPage: builder.query<QuestionListResult, QuestionListFilters>({
      async queryFn(filters) {
        try {
          const supabase = createClient();

          let examQuestionIds: string[] | null = null;
          if (filters.examId) {
            const { data: appearanceRows, error: appErr } = await supabase
              .from('question_appearances')
              .select('question_id')
              .eq('exam_id', filters.examId);

            if (appErr) {
              return { error: { status: 400, data: appErr.message } };
            }

            examQuestionIds = Array.from(
              new Set((appearanceRows ?? []).map((row) => row.question_id))
            );
            if (examQuestionIds.length === 0) {
              return { data: { items: [], nextCursor: null, totalCount: 0 } };
            }
          }

          let query = supabase
            .from('questions')
            .select(QUESTION_COLUMNS, { count: 'exact' })
            .order('created_at', { ascending: false })
            .order('id', { ascending: false })
            .limit(PAGE_SIZE + 1);

          if (filters.search?.trim()) {
            const cleaned = filters.search.trim().replace(/[%_]/g, '');
            query = query.or(`question_text.ilike.%${cleaned}%,passage.ilike.%${cleaned}%`);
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
          if (filters.answerVerified === 'true') {
            query = query.eq('answer_verified', true);
          } else if (filters.answerVerified === 'false') {
            query = query.eq('answer_verified', false);
          }

          if (filters.cursor) {
            query = query.or(
              `created_at.lt.${filters.cursor.createdAt},and(created_at.eq.${filters.cursor.createdAt},id.lt.${filters.cursor.id})`
            );
          }

          const { data, count, error } = await query;
          if (error) {
            return { error: { status: 400, data: error.message } };
          }

          const rows = (data ?? []) as QuestionRow[];
          const hasMore = rows.length > PAGE_SIZE;
          const items = hasMore ? rows.slice(0, PAGE_SIZE) : rows;
          const last = items[items.length - 1];

          return {
            data: {
              items,
              nextCursor: hasMore && last ? { createdAt: last.created_at, id: last.id } : null,
              totalCount: count ?? items.length,
            },
          };
        } catch (error) {
          return {
            error: {
              status: 500,
              data: error instanceof Error ? error.message : 'প্রশ্ন তালিকা লোড করা যায়নি',
            },
          };
        }
      },
      providesTags: ['Questions'],
    }),

    getQuestionDetail: builder.query<QuestionDetailData, string>({
      async queryFn(id) {
        try {
          const supabase = createClient();
          const [questionRes, appearancesRes, auditRes] = await Promise.all([
            supabase.from('questions').select(QUESTION_COLUMNS).eq('id', id).single(),
            supabase
              .from('question_appearances')
              .select('id, question_id, exam_id, exam_edition_id, year, question_number, created_at')
              .eq('question_id', id)
              .order('year', { ascending: false }),
            supabase
              .from('question_audit_log')
              .select('id, question_id, user_id, action, changed_fields, created_at')
              .eq('question_id', id)
              .order('created_at', { ascending: false })
              .limit(50),
          ]);

          if (questionRes.error || !questionRes.data) {
            return {
              error: { status: 404, data: questionRes.error?.message ?? 'প্রশ্নটি পাওয়া যায়নি' },
            };
          }

          return {
            data: {
              question: questionRes.data as QuestionRow,
              appearances: appearancesRes.data ?? [],
              auditLogs: auditRes.data ?? [],
            },
          };
        } catch (error) {
          return {
            error: {
              status: 500,
              data: error instanceof Error ? error.message : 'প্রশ্ন লোড করা যায়নি',
            },
          };
        }
      },
      providesTags: (_result, _err, id) => [{ type: 'Questions', id }, 'Questions'],
    }),

    createQuestion: builder.mutation<QuestionDetailData, SaveQuestionPayload>({
      async queryFn(payload) {
        try {
          const validationError = validateQuestionForSave(payload);
          if (validationError) {
            return { error: { status: 400, data: validationError } };
          }

          const supabase = createClient();
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (!user) {
            return { error: { status: 401, data: 'অনুগ্রহ করে লগইন করুন।' } };
          }

          const trimmedOptions = payload.options.map((opt) => opt.trim()) as [
            string,
            string,
            string,
            string,
          ];
          const textHash = await computeQuestionTextHash(payload.question_text, trimmedOptions);

          const { data: created, error: insertError } = await supabase
            .from('questions')
            .insert({
              subject_id: payload.subject_id,
              topic_id: payload.topic_id,
              passage: payload.passage?.trim() || null,
              question_text: payload.question_text.trim(),
              options: trimmedOptions,
              correct_option: payload.correct_option,
              explanation: payload.explanation?.trim() || null,
              explanation_source: payload.explanation_source,
              difficulty: payload.difficulty,
              language: payload.language,
              status: payload.status,
              answer_verified: payload.answer_verified,
              text_hash: textHash,
              created_by: user.id,
              verified_by: payload.answer_verified ? user.id : null,
            })
            .select(QUESTION_COLUMNS)
            .single();

          if (insertError || !created) {
            return {
              error: { status: 400, data: insertError?.message ?? 'প্রশ্ন সংরক্ষণ করা যায়নি' },
            };
          }

          let appearances: QuestionDetailData['appearances'] = [];
          if (payload.appearances.length > 0) {
            const { data: appData, error: appErr } = await supabase
              .from('question_appearances')
              .insert(
                payload.appearances.map((a) => ({
                  question_id: created.id,
                  exam_id: a.exam_id,
                  exam_edition_id: a.exam_edition_id,
                  year: a.year,
                  question_number: a.question_number,
                }))
              )
              .select('id, question_id, exam_id, exam_edition_id, year, question_number, created_at');

            if (appErr) {
              return { error: { status: 400, data: appErr.message } };
            }
            appearances = appData ?? [];
          }

          const { data: auditData } = await supabase
            .from('question_audit_log')
            .insert({
              question_id: created.id,
              user_id: user.id,
              action: 'create',
              changed_fields: {
                status: created.status,
                answer_verified: created.answer_verified,
                text_hash: created.text_hash,
              } as Json,
            })
            .select('id, question_id, user_id, action, changed_fields, created_at');

          return {
            data: {
              question: created as QuestionRow,
              appearances,
              auditLogs: auditData ?? [],
            },
          };
        } catch (error) {
          return {
            error: {
              status: 500,
              data: error instanceof Error ? error.message : 'প্রশ্ন তৈরি করা যায়নি',
            },
          };
        }
      },
      invalidatesTags: ['Questions'],
    }),

    updateQuestion: builder.mutation<QuestionDetailData, { id: string; payload: SaveQuestionPayload }>({
      async queryFn({ id, payload }) {
        try {
          const validationError = validateQuestionForSave(payload);
          if (validationError) {
            return { error: { status: 400, data: validationError } };
          }

          const supabase = createClient();
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (!user) {
            return { error: { status: 401, data: 'অনুগ্রহ করে লগইন করুন।' } };
          }

          const { data: previous, error: prevErr } = await supabase
            .from('questions')
            .select(QUESTION_COLUMNS)
            .eq('id', id)
            .single();

          if (prevErr || !previous) {
            return { error: { status: 404, data: 'প্রশ্নটি খুঁজে পাওয়া যায়নি' } };
          }

          const trimmedOptions = payload.options.map((opt) => opt.trim()) as [
            string,
            string,
            string,
            string,
          ];
          const textHash = await computeQuestionTextHash(payload.question_text, trimmedOptions);

          const { data: updated, error: updateErr } = await supabase
            .from('questions')
            .update({
              subject_id: payload.subject_id,
              topic_id: payload.topic_id,
              passage: payload.passage?.trim() || null,
              question_text: payload.question_text.trim(),
              options: trimmedOptions,
              correct_option: payload.correct_option,
              explanation: payload.explanation?.trim() || null,
              explanation_source: payload.explanation_source,
              difficulty: payload.difficulty,
              language: payload.language,
              status: payload.status,
              answer_verified: payload.answer_verified,
              text_hash: textHash,
              verified_by: payload.answer_verified ? user.id : null,
            })
            .eq('id', id)
            .select(QUESTION_COLUMNS)
            .single();

          if (updateErr || !updated) {
            return {
              error: { status: 400, data: updateErr?.message ?? 'প্রশ্ন আপডেট করা যায়নি' },
            };
          }

          const { error: delAppErr } = await supabase
            .from('question_appearances')
            .delete()
            .eq('question_id', id);
          if (delAppErr) {
            return { error: { status: 400, data: delAppErr.message } };
          }

          let appearances: QuestionDetailData['appearances'] = [];
          if (payload.appearances.length > 0) {
            const { data: appData, error: appErr } = await supabase
              .from('question_appearances')
              .insert(
                payload.appearances.map((a) => ({
                  question_id: id,
                  exam_id: a.exam_id,
                  exam_edition_id: a.exam_edition_id,
                  year: a.year,
                  question_number: a.question_number,
                }))
              )
              .select('id, question_id, exam_id, exam_edition_id, year, question_number, created_at');

            if (appErr) {
              return { error: { status: 400, data: appErr.message } };
            }
            appearances = appData ?? [];
          }

          const diff = computeQuestionAuditDiff(previous as QuestionRow, updated as QuestionRow);
          const action = previous.status !== updated.status ? 'status_change' : 'update';

          await supabase.from('question_audit_log').insert({
            question_id: id,
            user_id: user.id,
            action,
            changed_fields: diff as Json,
          });

          const { data: auditLogs } = await supabase
            .from('question_audit_log')
            .select('id, question_id, user_id, action, changed_fields, created_at')
            .eq('question_id', id)
            .order('created_at', { ascending: false })
            .limit(50);

          return {
            data: {
              question: updated as QuestionRow,
              appearances,
              auditLogs: auditLogs ?? [],
            },
          };
        } catch (error) {
          return {
            error: {
              status: 500,
              data: error instanceof Error ? error.message : 'প্রশ্ন আপডেট করা যায়নি',
            },
          };
        }
      },
      invalidatesTags: (_result, _err, arg) => [{ type: 'Questions', id: arg.id }, 'Questions'],
    }),
  }),
});

export const {
  useGetQuestionMetadataQuery,
  useGetQuestionsPageQuery,
  useGetQuestionDetailQuery,
  useCreateQuestionMutation,
  useUpdateQuestionMutation,
} = questionsApi;
