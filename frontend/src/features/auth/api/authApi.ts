import { baseApi } from '@/store/baseApi';
import { backendQuery } from '@/lib/backendQuery';
import { createClient } from '@/lib/supabase/client';
import type { Profile, ProfileUpdate } from '../types/auth.types';

export const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getMyProfile: builder.query<Profile | null, void>({
      async queryFn() {
        try {
          const supabase = createClient();
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (!user) return { data: null };

          const { data, error } = await supabase
            .from('profiles')
            .select('id, full_name, role, target_exam, exam_date, daily_goal, created_at, updated_at')
            .eq('id', user.id)
            .single();

          if (error) {
            return { error: { status: 400, data: error.message } };
          }

          return { data };
        } catch (error) {
          return {
            error: {
              status: 500,
              data: error instanceof Error ? error.message : 'প্রোফাইল লোড করতে সমস্যা হয়েছে',
            },
          };
        }
      },
      providesTags: ['Profile'],
    }),
    updateMyProfile: builder.mutation<Profile, Omit<ProfileUpdate, 'role' | 'id'>>({
      async queryFn(updates) {
        try {
          const supabase = createClient();
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (!user) {
            return { error: { status: 401, data: 'অনুগ্রহ করে লগইন করুন' } };
          }

          const { data, error } = await supabase
            .from('profiles')
            .update({
              full_name: updates.full_name,
              target_exam: updates.target_exam,
              exam_date: updates.exam_date,
              daily_goal: updates.daily_goal,
            })
            .eq('id', user.id)
            .select('id, full_name, role, target_exam, exam_date, daily_goal, created_at, updated_at')
            .single();

          if (error) {
            return { error: { status: 400, data: error.message } };
          }

          return { data };
        } catch (error) {
          return {
            error: {
              status: 500,
              data: error instanceof Error ? error.message : 'প্রোফাইল আপডেট করতে সমস্যা হয়েছে',
            },
          };
        }
      },
      invalidatesTags: ['Profile'],
    }),
    deleteMyAccount: builder.mutation<{ deleted: true }, void>({
      queryFn: () => backendQuery<{ deleted: true }>('/auth/me', { method: 'DELETE' }),
    }),
  }),
});

export const { useDeleteMyAccountMutation, useGetMyProfileQuery, useUpdateMyProfileMutation } =
  authApi;
