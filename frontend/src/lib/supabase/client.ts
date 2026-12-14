import { createBrowserClient } from '@supabase/ssr';
import type { Database } from '@/types/database.types';
import { getSupabasePublicEnv } from './config';

export function createClient() {
  const { url, anonKey, isConfigured } = getSupabasePublicEnv();
  if (!isConfigured) {
    throw new Error(
      'Supabase পরিবেশ চলক (.env.local) সেট করা হয়নি: NEXT_PUBLIC_SUPABASE_URL এবং NEXT_PUBLIC_SUPABASE_ANON_KEY প্রয়োজন।'
    );
  }

  return createBrowserClient<Database>(url, anonKey);
}
