import { NextResponse, type NextRequest } from 'next/server';
import { getSafeRedirectPath } from '@/features/auth/utils/roleGuard';
import { createClient } from '@/lib/supabase/server';

/** Google sign-in makes the account on the way, so a very new one still needs its goal. */
const NEW_ACCOUNT_MS = 2 * 60 * 1000;

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = getSafeRedirectPath(searchParams.get('next'), '/dashboard');

  if (code) {
    try {
      const supabase = await createClient();
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        const isNew = Date.now() - new Date(data.user.created_at).getTime() < NEW_ACCOUNT_MS;
        const target = isNew && next === '/dashboard' ? '/onboarding' : next;
        return NextResponse.redirect(`${origin}${target}`);
      }
    } catch {
      // Fall through to login with error query parameter
    }
  }

  return NextResponse.redirect(`${origin}/login?error=oauth_callback_failed`);
}
