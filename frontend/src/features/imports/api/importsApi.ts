import { backendQuery } from '@/lib/backendQuery';
import { createClient } from '@/lib/supabase/client';
import { baseApi } from '@/store/baseApi';
import type {
  ApproveSectionPayload,
  CreateImportPayload,
  ImportCursor,
  ImportDetail,
  ImportList,
  ImportRow,
  ImportSetup,
  ReviewQuestionPayload,
  ReviewSectionPayload,
} from '../types/imports.types';

type InImport<T = object> = { importId: string } & T;

export async function uploadPageImage(path: string, image: Blob): Promise<void> {
  const { error } = await createClient()
    .storage.from('papers')
    .upload(path, image, { contentType: 'image/jpeg', upsert: true });
  if (error) throw new Error(`ছবি আপলোড হয়নি: ${error.message}`);
}

const touches = (_result: unknown, _error: unknown, { importId }: InImport) => [
  { type: 'Imports' as const, id: importId },
  { type: 'Imports' as const, id: 'LIST' },
];

export const importsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getImportSetup: builder.query<ImportSetup, void>({
      queryFn: () => backendQuery<ImportSetup>('/imports/setup'),
    }),

    listImports: builder.infiniteQuery<ImportList, void, ImportCursor | null>({
      infiniteQueryOptions: {
        initialPageParam: null,
        getNextPageParam: (last) => last.nextCursor ?? undefined,
      },
      queryFn: ({ pageParam }) => {
        const query = pageParam
          ? `?${new URLSearchParams({ cursorCreatedAt: pageParam.createdAt, cursorId: pageParam.id })}`
          : '';
        return backendQuery<ImportList>(`/imports${query}`);
      },
      providesTags: [{ type: 'Imports', id: 'LIST' }],
    }),

    getImport: builder.query<ImportDetail, string>({
      queryFn: (id) => backendQuery<ImportDetail>(`/imports/${id}`),
      providesTags: (_result, _error, id) => [{ type: 'Imports', id }],
    }),

    createImport: builder.mutation<ImportRow, CreateImportPayload>({
      queryFn: (body) => backendQuery<ImportRow>('/imports', { method: 'POST', body }),
      invalidatesTags: [{ type: 'Imports', id: 'LIST' }, 'Taxonomy'],
    }),

    processImport: builder.mutation<unknown, InImport<{ pageNo?: number }>>({
      queryFn: ({ importId, pageNo }) =>
        backendQuery(`/imports/${importId}/process`, {
          method: 'POST',
          body: pageNo === undefined ? {} : { page_no: pageNo },
        }),
      invalidatesTags: touches,
    }),

    pasteExtraction: builder.mutation<unknown, InImport<{ pageNo: number; text: string }>>({
      queryFn: ({ importId, pageNo, text }) =>
        backendQuery(`/imports/${importId}/pages/${pageNo}/paste`, { method: 'POST', body: { text } }),
      invalidatesTags: touches,
    }),

    reviewQuestion: builder.mutation<
      unknown,
      InImport<{ questionId: string; input: ReviewQuestionPayload }>
    >({
      queryFn: ({ importId, questionId, input }) =>
        backendQuery(`/imports/${importId}/questions/${questionId}`, { method: 'PUT', body: input }),
      invalidatesTags: (result, error, arg) => [...touches(result, error, arg), 'Questions'],
    }),

    publishQuestions: builder.mutation<
      { published: number; skipped: number },
      InImport<{ questionIds: string[] }>
    >({
      queryFn: ({ importId, questionIds }) =>
        backendQuery<{ published: number; skipped: number }>(`/imports/${importId}/questions/publish`, {
          method: 'POST',
          body: { question_ids: questionIds },
        }),
      invalidatesTags: (result, error, arg) => [...touches(result, error, arg), 'Questions'],
    }),

    decideDuplicate: builder.mutation<
      unknown,
      InImport<{ questionId: string; decision: 'same_question' | 'different_question' }>
    >({
      queryFn: ({ importId, questionId, decision }) =>
        backendQuery(`/imports/${importId}/questions/${questionId}/duplicate`, {
          method: 'POST',
          body: { decision },
        }),
      invalidatesTags: (result, error, arg) => [...touches(result, error, arg), 'Questions'],
    }),

    decideExamNames: builder.mutation<unknown, InImport<{ eventId: string; accept: boolean }>>({
      queryFn: ({ importId, eventId, accept }) =>
        backendQuery(`/imports/${importId}/events/${eventId}/exams`, {
          method: 'POST',
          body: { accept },
        }),
      invalidatesTags: (result, error, arg) => [...touches(result, error, arg), 'Questions'],
    }),

    reviewSection: builder.mutation<
      unknown,
      InImport<
        { sectionId: string } & (
          | { action: 'save'; input: ReviewSectionPayload }
          | { action: 'approve'; input: ApproveSectionPayload }
        )
      >
    >({
      queryFn: ({ importId, sectionId, action, input }) =>
        action === 'approve'
          ? backendQuery(`/imports/${importId}/sections/${sectionId}/approve`, {
              method: 'POST',
              body: input,
            })
          : backendQuery(`/imports/${importId}/sections/${sectionId}`, { method: 'PUT', body: input }),
      invalidatesTags: (result, error, arg) => [...touches(result, error, arg), 'Articles'],
    }),

    rejectSection: builder.mutation<unknown, InImport<{ sectionId: string }>>({
      queryFn: ({ importId, sectionId }) =>
        backendQuery(`/imports/${importId}/sections/${sectionId}/reject`, { method: 'POST' }),
      invalidatesTags: touches,
    }),
  }),
});

export const {
  useGetImportSetupQuery,
  useListImportsInfiniteQuery,
  useGetImportQuery,
  useCreateImportMutation,
  useProcessImportMutation,
  usePasteExtractionMutation,
  useReviewQuestionMutation,
  usePublishQuestionsMutation,
  useDecideDuplicateMutation,
  useDecideExamNamesMutation,
  useReviewSectionMutation,
  useRejectSectionMutation,
} = importsApi;
