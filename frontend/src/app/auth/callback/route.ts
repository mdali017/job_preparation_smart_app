import { NextResponse, type NextRequest } from 'next/server';
import { getSafeRedirectPath } from '@/features/auth/utils/roleGuard';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = getSafeRedirectPath(searchParams.get('next'), '/dashboard');

  if (code) {
    try {
      const supabase = await createClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(`${origin}${next}`);
      }
    } catch {
      // Fall through to login with error query parameter
    }
  }

  return NextResponse.redirect(`${origin}/login?error=oauth_callback_failed`);
}
