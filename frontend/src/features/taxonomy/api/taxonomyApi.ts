import { baseApi } from '@/store/baseApi';
import { createClient } from '@/lib/supabase/client';
import type {
  ExamRow,
  ExamSyllabusRow,
  SubjectRow,
  TaxonomyTreeData,
  TopicRow,
} from '../types/taxonomy.types';
import {
  buildTaxonomySlug,
  getDeleteExamBlockReason,
  getDeleteSubjectBlockReason,
  getDeleteTopicBlockReason,
} from '../utils/taxonomyRules';

/** The database keeps topic names unique (migration 0011). */
function mapTopicNameError(error: { message: string; code: string } | null, fallback: string): string {
  return error?.code === '23505' ? 'এই নামের টপিক আগে থেকেই আছে।' : (error?.message ?? fallback);
}

function mapDeleteErrorMessage(fallback: string, pgCode?: string): string {
  if (pgCode === '23503') {
    return 'এই নোডের সাথে প্রশ্ন বা উপ-নোড যুক্ত থাকায় এটি মুছে ফেলা যাবে না।';
  }
  return fallback;
}

export const taxonomyApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getTaxonomyTree: builder.query<TaxonomyTreeData, void>({
      async queryFn() {
        try {
          const supabase = createClient();
          const [examsRes, subjectsRes, topicsRes, syllabiRes] = await Promise.all([
            supabase
              .from('exams')
              .select('id, slug, name_bn, name_en, description_bn, sort_order, is_active, created_at, updated_at')
              .order('sort_order', { ascending: true }),
            supabase
              .from('subjects')
              .select('id, slug, name_bn, name_en, sort_order, created_at, updated_at')
              .order('sort_order', { ascending: true }),
            supabase
              .from('topics')
              .select('id, subject_id, parent_id, name_bn, name_en, sort_order, created_at, updated_at')
              .order('sort_order', { ascending: true }),
            supabase
              .from('exam_syllabi')
              .select('id, exam_id, subject_id, question_count, marks, sort_order, created_at, updated_at')
              .order('sort_order', { ascending: true }),
          ]);

          const err = examsRes.error || subjectsRes.error || topicsRes.error || syllabiRes.error;
          if (err) {
            return { error: { status: 400, data: err.message } };
          }

          return {
            data: {
              exams: examsRes.data ?? [],
              subjects: subjectsRes.data ?? [],
              topics: topicsRes.data ?? [],
              syllabi: syllabiRes.data ?? [],
            },
          };
        } catch (error) {
          return {
            error: {
              status: 500,
              data: error instanceof Error ? error.message : 'ট্যাক্সোনমি লোড করা যায়নি',
            },
          };
        }
      },
      providesTags: ['Taxonomy'],
    }),

    createExam: builder.mutation<
      ExamRow,
      { name_bn: string; name_en?: string | null; description_bn?: string | null; sort_order?: number }
    >({
      async queryFn(input) {
        try {
          const supabase = createClient();
          const slug = buildTaxonomySlug(input.name_en, input.name_bn, 'exam');
          const { data, error } = await supabase
            .from('exams')
            .insert({
              slug,
              name_bn: input.name_bn.trim(),
              name_en: input.name_en?.trim() || null,
              description_bn: input.description_bn?.trim() || null,
              sort_order: input.sort_order ?? 0,
            })
            .select('id, slug, name_bn, name_en, description_bn, sort_order, is_active, created_at, updated_at')
            .single();

          if (error || !data) {
            return { error: { status: 400, data: error?.message ?? 'পরীক্ষা যোগ করা যায়নি' } };
          }
          return { data };
        } catch (error) {
          return {
            error: {
              status: 500,
              data: error instanceof Error ? error.message : 'পরীক্ষা যোগ করা যায়নি',
            },
          };
        }
      },
      invalidatesTags: ['Taxonomy'],
    }),

    updateExam: builder.mutation<
      ExamRow,
      { id: string; name_bn: string; name_en?: string | null; description_bn?: string | null }
    >({
      async queryFn({ id, name_bn, name_en, description_bn }) {
        try {
          const supabase = createClient();
          const { data, error } = await supabase
            .from('exams')
            .update({
              name_bn: name_bn.trim(),
              name_en: name_en?.trim() || null,
              description_bn: description_bn?.trim() || null,
            })
            .eq('id', id)
            .select('id, slug, name_bn, name_en, description_bn, sort_order, is_active, created_at, updated_at')
            .single();

          if (error || !data) {
            return { error: { status: 400, data: error?.message ?? 'পরীক্ষা আপডেট করা যায়নি' } };
          }
          return { data };
        } catch (error) {
          return {
            error: {
              status: 500,
              data: error instanceof Error ? error.message : 'পরীক্ষা আপডেট করা যায়নি',
            },
          };
        }
      },
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          taxonomyApi.util.updateQueryData('getTaxonomyTree', undefined, (draft) => {
            const target = draft.exams.find((e) => e.id === arg.id);
            if (target) {
              target.name_bn = arg.name_bn.trim();
              target.name_en = arg.name_en?.trim() || null;
              if (arg.description_bn !== undefined) {
                target.description_bn = arg.description_bn?.trim() || null;
              }
            }
          })
        );
        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
      invalidatesTags: ['Taxonomy'],
    }),

    deleteExam: builder.mutation<string, string>({
      async queryFn(id) {
        try {
          const supabase = createClient();
          const [appearancesRes, editionsRes] = await Promise.all([
            supabase
              .from('question_appearances')
              .select('id', { count: 'exact', head: true })
              .eq('exam_id', id),
            supabase
              .from('exam_editions')
              .select('id', { count: 'exact', head: true })
              .eq('exam_id', id),
          ]);

          const blockReason = getDeleteExamBlockReason({
            questionAppearancesCount: appearancesRes.count ?? 0,
            editionsCount: editionsRes.count ?? 0,
          });
          if (blockReason) {
            return { error: { status: 409, data: blockReason } };
          }

          const { error } = await supabase.from('exams').delete().eq('id', id);
          if (error) {
            return {
              error: {
                status: 400,
                data: mapDeleteErrorMessage(error.message, error.code),
              },
            };
          }
          return { data: id };
        } catch (error) {
          return {
            error: {
              status: 500,
              data: error instanceof Error ? error.message : 'পরীক্ষা মুছে ফেলা যায়নি',
            },
          };
        }
      },
      invalidatesTags: ['Taxonomy'],
    }),

    createSubject: builder.mutation<
      SubjectRow,
      { name_bn: string; name_en?: string | null; sort_order?: number }
    >({
      async queryFn(input) {
        try {
          const supabase = createClient();
          const slug = buildTaxonomySlug(input.name_en, input.name_bn, 'subject');
          const { data, error } = await supabase
            .from('subjects')
            .insert({
              slug,
              name_bn: input.name_bn.trim(),
              name_en: input.name_en?.trim() || null,
              sort_order: input.sort_order ?? 0,
            })
            .select('id, slug, name_bn, name_en, sort_order, created_at, updated_at')
            .single();

          if (error || !data) {
            return { error: { status: 400, data: error?.message ?? 'বিষয় যোগ করা যায়নি' } };
          }
          return { data };
        } catch (error) {
          return {
            error: {
              status: 500,
              data: error instanceof Error ? error.message : 'বিষয় যোগ করা যায়নি',
            },
          };
        }
      },
      invalidatesTags: ['Taxonomy'],
    }),

    updateSubject: builder.mutation<
      SubjectRow,
      { id: string; name_bn: string; name_en?: string | null }
    >({
      async queryFn({ id, name_bn, name_en }) {
        try {
          const supabase = createClient();
          const { data, error } = await supabase
            .from('subjects')
            .update({
              name_bn: name_bn.trim(),
              name_en: name_en?.trim() || null,
            })
            .eq('id', id)
            .select('id, slug, name_bn, name_en, sort_order, created_at, updated_at')
            .single();

          if (error || !data) {
            return { error: { status: 400, data: error?.message ?? 'বিষয় আপডেট করা যায়নি' } };
          }
          return { data };
        } catch (error) {
          return {
            error: {
              status: 500,
              data: error instanceof Error ? error.message : 'বিষয় আপডেট করা যায়নি',
            },
          };
        }
      },
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          taxonomyApi.util.updateQueryData('getTaxonomyTree', undefined, (draft) => {
            const target = draft.subjects.find((s) => s.id === arg.id);
            if (target) {
              target.name_bn = arg.name_bn.trim();
              target.name_en = arg.name_en?.trim() || null;
            }
          })
        );
        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
      invalidatesTags: ['Taxonomy'],
    }),

    reorderSubjects: builder.mutation<boolean, Array<{ id: string; sort_order: number }>>({
      async queryFn(items) {
        try {
          const supabase = createClient();
          for (const item of items) {
            const { error } = await supabase
              .from('subjects')
              .update({ sort_order: item.sort_order })
              .eq('id', item.id);
            if (error) {
              return { error: { status: 400, data: error.message } };
            }
          }
          return { data: true };
        } catch (error) {
          return {
            error: {
              status: 500,
              data: error instanceof Error ? error.message : 'ক্রম পরিবর্তন করা যায়নি',
            },
          };
        }
      },
      async onQueryStarted(items, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          taxonomyApi.util.updateQueryData('getTaxonomyTree', undefined, (draft) => {
            for (const item of items) {
              const found = draft.subjects.find((s) => s.id === item.id);
              if (found) found.sort_order = item.sort_order;
            }
            draft.subjects.sort((a, b) => a.sort_order - b.sort_order);
          })
        );
        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
      invalidatesTags: ['Taxonomy'],
    }),

    deleteSubject: builder.mutation<string, string>({
      async queryFn(id) {
        try {
          const supabase = createClient();
          const [questionsRes, topicsRes, syllabiRes] = await Promise.all([
            supabase
              .from('questions')
              .select('id', { count: 'exact', head: true })
              .eq('subject_id', id),
            supabase
              .from('topics')
              .select('id', { count: 'exact', head: true })
              .eq('subject_id', id),
            supabase
              .from('exam_syllabi')
              .select('id', { count: 'exact', head: true })
              .eq('subject_id', id),
          ]);

          const blockReason = getDeleteSubjectBlockReason({
            questionsCount: questionsRes.count ?? 0,
            topicsCount: topicsRes.count ?? 0,
            syllabiCount: syllabiRes.count ?? 0,
          });
          if (blockReason) {
            return { error: { status: 409, data: blockReason } };
          }

          const { error } = await supabase.from('subjects').delete().eq('id', id);
          if (error) {
            return {
              error: {
                status: 400,
                data: mapDeleteErrorMessage(error.message, error.code),
              },
            };
          }
          return { data: id };
        } catch (error) {
          return {
            error: {
              status: 500,
              data: error instanceof Error ? error.message : 'বিষয় মুছে ফেলা যায়নি',
            },
          };
        }
      },
      invalidatesTags: ['Taxonomy'],
    }),

    createTopic: builder.mutation<
      TopicRow,
      {
        subject_id: string;
        parent_id?: string | null;
        name_bn: string;
        name_en?: string | null;
        sort_order?: number;
      }
    >({
      async queryFn(input) {
        try {
          const supabase = createClient();
          const { data, error } = await supabase
            .from('topics')
            .insert({
              subject_id: input.subject_id,
              parent_id: input.parent_id ?? null,
              name_bn: input.name_bn.trim(),
              name_en: input.name_en?.trim() || null,
              sort_order: input.sort_order ?? 0,
            })
            .select('id, subject_id, parent_id, name_bn, name_en, sort_order, created_at, updated_at')
            .single();

          if (error || !data) {
            return { error: { status: 400, data: mapTopicNameError(error, 'টপিক যোগ করা যায়নি') } };
          }
          return { data };
        } catch (error) {
          return {
            error: {
              status: 500,
              data: error instanceof Error ? error.message : 'টপিক যোগ করা যায়নি',
            },
          };
        }
      },
      invalidatesTags: ['Taxonomy'],
    }),

    updateTopic: builder.mutation<
      TopicRow,
      { id: string; name_bn: string; name_en?: string | null }
    >({
      async queryFn({ id, name_bn, name_en }) {
        try {
          const supabase = createClient();
          const { data, error } = await supabase
            .from('topics')
            .update({
              name_bn: name_bn.trim(),
              name_en: name_en?.trim() || null,
            })
            .eq('id', id)
            .select('id, subject_id, parent_id, name_bn, name_en, sort_order, created_at, updated_at')
            .single();

          if (error || !data) {
            return { error: { status: 400, data: mapTopicNameError(error, 'টপিক আপডেট করা যায়নি') } };
          }
          return { data };
        } catch (error) {
          return {
            error: {
              status: 500,
              data: error instanceof Error ? error.message : 'টপিক আপডেট করা যায়নি',
            },
          };
        }
      },
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          taxonomyApi.util.updateQueryData('getTaxonomyTree', undefined, (draft) => {
            const target = draft.topics.find((t) => t.id === arg.id);
            if (target) {
              target.name_bn = arg.name_bn.trim();
              target.name_en = arg.name_en?.trim() || null;
            }
          })
        );
        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
      invalidatesTags: ['Taxonomy'],
    }),

    reorderTopics: builder.mutation<boolean, Array<{ id: string; sort_order: number }>>({
      async queryFn(items) {
        try {
          const supabase = createClient();
          for (const item of items) {
            const { error } = await supabase
              .from('topics')
              .update({ sort_order: item.sort_order })
              .eq('id', item.id);
            if (error) {
              return { error: { status: 400, data: error.message } };
            }
          }
          return { data: true };
        } catch (error) {
          return {
            error: {
              status: 500,
              data: error instanceof Error ? error.message : 'টপিকের ক্রম পরিবর্তন করা যায়নি',
            },
          };
        }
      },
      async onQueryStarted(items, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          taxonomyApi.util.updateQueryData('getTaxonomyTree', undefined, (draft) => {
            for (const item of items) {
              const found = draft.topics.find((t) => t.id === item.id);
              if (found) found.sort_order = item.sort_order;
            }
            draft.topics.sort((a, b) => a.sort_order - b.sort_order);
          })
        );
        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
      invalidatesTags: ['Taxonomy'],
    }),

    deleteTopic: builder.mutation<string, string>({
      async queryFn(id) {
        try {
          const supabase = createClient();
          const [questionsRes, childTopicsRes] = await Promise.all([
            supabase
              .from('questions')
              .select('id', { count: 'exact', head: true })
              .eq('topic_id', id),
            supabase
              .from('topics')
              .select('id', { count: 'exact', head: true })
              .eq('parent_id', id),
          ]);

          const blockReason = getDeleteTopicBlockReason({
            questionsCount: questionsRes.count ?? 0,
            childTopicsCount: childTopicsRes.count ?? 0,
          });
          if (blockReason) {
            return { error: { status: 409, data: blockReason } };
          }

          const { error } = await supabase.from('topics').delete().eq('id', id);
          if (error) {
            return {
              error: {
                status: 400,
                data: mapDeleteErrorMessage(error.message, error.code),
              },
            };
          }
          return { data: id };
        } catch (error) {
          return {
            error: {
              status: 500,
              data: error instanceof Error ? error.message : 'টপিক মুছে ফেলা যায়নি',
            },
          };
        }
      },
      invalidatesTags: ['Taxonomy'],
    }),

    upsertSyllabus: builder.mutation<
      ExamSyllabusRow,
      { exam_id: string; subject_id: string; question_count: number; marks: number; sort_order?: number }
    >({
      async queryFn(input) {
        try {
          const supabase = createClient();
          const { data, error } = await supabase
            .from('exam_syllabi')
            .upsert(
              {
                exam_id: input.exam_id,
                subject_id: input.subject_id,
                question_count: input.question_count,
                marks: input.marks,
                sort_order: input.sort_order ?? 0,
              },
              { onConflict: 'exam_id,subject_id' }
            )
            .select('id, exam_id, subject_id, question_count, marks, sort_order, created_at, updated_at')
            .single();

          if (error || !data) {
            return { error: { status: 400, data: error?.message ?? 'সিলেবাস সংরক্ষণ করা যায়নি' } };
          }
          return { data };
        } catch (error) {
          return {
            error: {
              status: 500,
              data: error instanceof Error ? error.message : 'সিলেবাস সংরক্ষণ করা যায়নি',
            },
          };
        }
      },
      invalidatesTags: ['Taxonomy'],
    }),

    deleteSyllabus: builder.mutation<string, string>({
      async queryFn(id) {
        try {
          const supabase = createClient();
          const { error } = await supabase.from('exam_syllabi').delete().eq('id', id);
          if (error) {
            return { error: { status: 400, data: error.message } };
          }
          return { data: id };
        } catch (error) {
          return {
            error: {
              status: 500,
              data: error instanceof Error ? error.message : 'সিলেবাস সারি মুছে ফেলা যায়নি',
            },
          };
        }
      },
      invalidatesTags: ['Taxonomy'],
    }),
  }),
});

export const {
  useGetTaxonomyTreeQuery,
  useCreateExamMutation,
  useUpdateExamMutation,
  useDeleteExamMutation,
  useCreateSubjectMutation,
  useUpdateSubjectMutation,
  useReorderSubjectsMutation,
  useDeleteSubjectMutation,
  useCreateTopicMutation,
  useUpdateTopicMutation,
  useReorderTopicsMutation,
  useDeleteTopicMutation,
  useUpsertSyllabusMutation,
  useDeleteSyllabusMutation,
} = taxonomyApi;
