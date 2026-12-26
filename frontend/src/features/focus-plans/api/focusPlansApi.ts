import { backendQuery } from '@/lib/backendQuery';
import { baseApi } from '@/store/baseApi';
import type {
  FocusPlan,
  FocusPlanDetail,
  PlanAvailability,
  PlanRequest,
  WeakTopic,
} from '../types/focusPlans.types';

export const focusPlansApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    listPlans: builder.query<FocusPlan[], void>({
      queryFn: () => backendQuery<FocusPlan[]>('/focus-plans'),
      providesTags: ['StudyPlan'],
    }),
    getPlan: builder.query<FocusPlanDetail, string>({
      queryFn: (id) => backendQuery<FocusPlanDetail>(`/focus-plans/${id}`),
      providesTags: ['StudyPlan'],
    }),
    getWeakTopics: builder.query<WeakTopic[], void>({
      queryFn: () => backendQuery<WeakTopic[]>('/focus-plans/weak-topics'),
      keepUnusedDataFor: 0,
    }),
    checkPlan: builder.mutation<PlanAvailability, PlanRequest>({
      queryFn: (body) =>
        backendQuery<PlanAvailability>('/focus-plans/availability', { method: 'POST', body }),
    }),
    createPlan: builder.mutation<FocusPlan, PlanRequest & { allow_repeats: boolean }>({
      queryFn: (body) => backendQuery<FocusPlan>('/focus-plans', { method: 'POST', body }),
      invalidatesTags: (result) => (result ? ['StudyPlan', 'DailyTask'] : []),
    }),
    changePlanStatus: builder.mutation<
      FocusPlan,
      { id: string; status: 'active' | 'paused' | 'cancelled' }
    >({
      queryFn: ({ id, status }) =>
        backendQuery<FocusPlan>(`/focus-plans/${id}/status`, { method: 'PUT', body: { status } }),
      invalidatesTags: (result) => (result ? ['StudyPlan', 'DailyTask'] : []),
    }),
  }),
});

export const {
  useListPlansQuery,
  useGetPlanQuery,
  useGetWeakTopicsQuery,
  useCheckPlanMutation,
  useCreatePlanMutation,
  useChangePlanStatusMutation,
} = focusPlansApi;
