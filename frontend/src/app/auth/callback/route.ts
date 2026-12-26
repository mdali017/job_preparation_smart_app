import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { getSafeRedirectPath } from '@/features/auth/utils/roleGuard';
import { createClient } from '@/lib/supabase/server';

/** Google sign-in makes the account on the way, so a very new one still needs its goal. */
const NEW_ACCOUNT_MS = 2 * 60 * 1000;
const EMAIL_LINKS: readonly string[] = ['email', 'signup', 'recovery'] satisfies EmailOtpType[];

/**
 * A `code` only works in the browser that asked for it. Email templates that send a
 * `token_hash` instead (docs/deploy.md) also work when the mail is opened somewhere else.
 */
async function signInFromLink(params: URLSearchParams) {
  const { auth } = await createClient();
  const code = params.get('code');
  if (code) return auth.exchangeCodeForSession(code);
  const token_hash = params.get('token_hash');
  const type = params.get('type');
  if (token_hash && type && EMAIL_LINKS.includes(type)) {
    return auth.verifyOtp({ token_hash, type: type as EmailOtpType });
  }
  return null;
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const next = getSafeRedirectPath(searchParams.get('next'), '/dashboard');

  try {
    const user = (await signInFromLink(searchParams))?.data.user;
    if (user) {
      const isNew = Date.now() - new Date(user.created_at).getTime() < NEW_ACCOUNT_MS;
      const target = isNew && next === '/dashboard' ? '/onboarding' : next;
      return NextResponse.redirect(`${origin}${target}`);
    }
  } catch {
    // Same answer as for a link that is too old.
  }

  const retry = next === '/reset-password' ? '/forgot-password' : '/login';
  return NextResponse.redirect(`${origin}${retry}?error=link`);
}
