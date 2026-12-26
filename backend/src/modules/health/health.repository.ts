import { env, isSupabaseConfigured } from '../../core/config/env.js';
import { createUserSupabaseClient } from '../../core/database/supabaseClient.js';

export class HealthRepository {
  async checkDatabaseConnectivity(): Promise<'connected' | 'not_configured' | 'error'> {
    if (!isSupabaseConfigured()) {
      return 'not_configured';
    }

    try {
      // As a visitor: anyone may open this route, so it must not use the server's key.
      const client = createUserSupabaseClient(env.SUPABASE_ANON_KEY);
      const { error } = await client.from('exams').select('id').limit(1);
      return error ? 'error' : 'connected';
    } catch {
      return 'error';
    }
  }
}
