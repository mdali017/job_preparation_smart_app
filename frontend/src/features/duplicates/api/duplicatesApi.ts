import { backendQuery } from '@/lib/backendQuery';
import { baseApi } from '@/store/baseApi';
import type { DuplicateCursor, DuplicatePage, PairDecision } from '../types/duplicates.types';

export const duplicatesApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    listDuplicates: builder.infiniteQuery<DuplicatePage, void, DuplicateCursor | null>({
      infiniteQueryOptions: {
        initialPageParam: null,
        getNextPageParam: (last) => last.nextCursor ?? undefined,
      },
      queryFn: ({ pageParam }) => {
        const query = pageParam
          ? `?${new URLSearchParams({ cursorCreatedAt: pageParam.createdAt, cursorId: pageParam.id })}`
          : '';
        return backendQuery<DuplicatePage>(`/duplicates${query}`);
      },
      providesTags: ['Duplicates'],
    }),

    decidePair: builder.mutation<unknown, { eventId: string; decision: PairDecision }>({
      queryFn: ({ eventId, decision }) =>
        backendQuery(`/duplicates/${eventId}/decision`, { method: 'POST', body: { decision } }),
      invalidatesTags: ['Duplicates', 'Questions', 'Imports'],
    }),
  }),
});

export const { useListDuplicatesInfiniteQuery, useDecidePairMutation } = duplicatesApi;
