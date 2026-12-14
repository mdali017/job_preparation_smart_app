import { NextResponse } from 'next/server';
import { getSupabasePublicEnv } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { isConfigured } = getSupabasePublicEnv();

  if (!isConfigured) {
    return NextResponse.json({
      status: 'ok',
      service: 'chakri-prep-frontend',
      database: 'not_configured',
      timestamp: new Date().toISOString(),
    });
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.from('exams').select('id').limit(1);

    if (error) {
      return NextResponse.json(
        {
          status: 'degraded',
          service: 'chakri-prep-frontend',
          database: 'error',
          timestamp: new Date().toISOString(),
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      status: 'ok',
      service: 'chakri-prep-frontend',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      {
        status: 'degraded',
        service: 'chakri-prep-frontend',
        database: 'error',
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
