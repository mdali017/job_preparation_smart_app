import { backendQuery } from '@/lib/backendQuery';
import { baseApi } from '@/store/baseApi';
import type {
  CompareNoteArgs,
  NoteComparison,
  NoteDraft,
  NoteListItem,
  SaveNotePayload,
  StoredNote,
  TopicNoteForEditing,
} from '../types/notesAdmin.types';

export const notesAdminApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    listNotes: builder.query<NoteListItem[], void>({
      queryFn: () => backendQuery<NoteListItem[]>('/articles'),
      providesTags: ['Articles'],
    }),

    /** Never cached: writing must always start from the newest version. */
    getNoteForEditing: builder.query<TopicNoteForEditing, string>({
      queryFn: (topicId) => backendQuery<TopicNoteForEditing>(`/articles/${topicId}`),
      keepUnusedDataFor: 0,
    }),

    saveNote: builder.mutation<StoredNote, { topicId: string; input: SaveNotePayload }>({
      queryFn: ({ topicId, input }) =>
        backendQuery<StoredNote>(`/articles/${topicId}`, { method: 'PUT', body: input }),
      invalidatesTags: ['Articles'],
    }),

    /** Written from the topic's published questions; stored only when the editor saves it. */
    draftNote: builder.mutation<NoteDraft, string>({
      queryFn: (topicId) =>
        backendQuery<NoteDraft>(`/articles/${topicId}/draft`, { method: 'POST' }),
    }),

    /** What a section would add to the note its topic already has. Changes nothing. */
    compareNote: builder.query<NoteComparison, CompareNoteArgs>({
      queryFn: ({ topicId, ...section }) =>
        backendQuery<NoteComparison>(`/articles/${topicId}/compare`, {
          method: 'POST',
          body: section,
        }),
      providesTags: ['Articles'],
      keepUnusedDataFor: 10,
    }),
  }),
});

export const {
  useListNotesQuery,
  useGetNoteForEditingQuery,
  useSaveNoteMutation,
  useDraftNoteMutation,
  useCompareNoteQuery,
} = notesAdminApi;
