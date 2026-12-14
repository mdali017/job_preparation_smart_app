import { isSupabaseConfigured } from '../../core/config/env.js';
import { getSupabaseAdminClient } from '../../core/database/supabaseClient.js';

export class HealthRepository {
  async checkDatabaseConnectivity(): Promise<'connected' | 'not_configured' | 'error'> {
    if (!isSupabaseConfigured()) {
      return 'not_configured';
    }

    try {
      const client = getSupabaseAdminClient();
      const { error } = await client.from('exams').select('id').limit(1);
      return error ? 'error' : 'connected';
    } catch {
      return 'error';
    }
  }
}
