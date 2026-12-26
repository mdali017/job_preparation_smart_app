import { backendQuery } from '@/lib/backendQuery';
import { baseApi } from '@/store/baseApi';
import type { Today } from '../types/dailyTasks.types';

export const dailyTasksApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /** The first call of a day makes the task; every later call returns the same one. */
    getToday: builder.query<Today, void>({
      queryFn: () => backendQuery<Today>('/daily-tasks/today', { method: 'POST' }),
      providesTags: ['DailyTask'],
    }),
  }),
});

export const { useGetTodayQuery } = dailyTasksApi;
