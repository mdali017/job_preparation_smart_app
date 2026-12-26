import {
  createUserSupabaseClient,
  getSupabaseAdminClient,
} from '../../core/database/supabaseClient.js';
import { AppError } from '../../core/errors/AppError.js';
import { logger } from '../../core/logger/logger.js';
import type { ProfileDto, UpdateProfileInput } from './auth.types.js';

const PROFILE_COLUMNS =
  'id, full_name, role, target_exam, exam_date, daily_goal, created_at, updated_at';

export class AuthRepository {
  async getProfileByUserId(userId: string, accessToken: string): Promise<ProfileDto> {
    const client = createUserSupabaseClient(accessToken);
    const { data, error } = await client
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', userId)
      .single();

    if (error || !data) {
      throw new AppError('প্রোফাইল পাওয়া যায়নি', 404, 'NOT_FOUND');
    }

    return data as ProfileDto;
  }

  async updateOwnProfile(
    userId: string,
    accessToken: string,
    input: UpdateProfileInput
  ): Promise<ProfileDto> {
    const client = createUserSupabaseClient(accessToken);
    const { data, error } = await client
      .from('profiles')
      .update(input)
      .eq('id', userId)
      .select(PROFILE_COLUMNS)
      .single();

    if (error || !data) {
      throw new AppError('প্রোফাইল আপডেট করা যায়নি', 400, 'BAD_REQUEST');
    }

    return data as ProfileDto;
  }

  async deleteUser(userId: string): Promise<void> {
    const { error } = await getSupabaseAdminClient().auth.admin.deleteUser(userId);
    if (!error) return;
    logger.error('Account could not be deleted', { message: error.message });
    throw new AppError('অ্যাকাউন্ট মোছা যায়নি। একটু পরে আবার চেষ্টা করুন।', 503, 'SERVICE_UNAVAILABLE');
  }
}
