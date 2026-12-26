import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { AppHeader } from '@/components/layout/AppHeader';
import { getSupabasePublicEnv } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';
import { canAccessAdminRoute } from '../utils/roleGuard';
import { LogoutButton } from './LogoutButton';

interface SignedInPageProps {
  /** This page's own path, to come back to after login. */
  path: string;
  back: { href: string; label: string };
  staffOnly?: boolean;
  children: React.ReactNode;
}

/** Page frame that sends visitors to login, and non-staff away from staff pages. */
export async function SignedInPage({ path, back, staffOnly = false, children }: SignedInPageProps) {
  const loginPath = `/login?next=${path}`;
  if (!getSupabasePublicEnv().isConfigured) redirect(loginPath);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(loginPath);

  if (staffOnly) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();
    if (!canAccessAdminRoute(profile?.role)) redirect('/403');
  }

  return (
    <div className="min-h-dvh bg-[var(--bg-page)]">
      <AppHeader
        rightSlot={
          <>
            <Link
              href={back.href}
              className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)] sm:px-3.5"
            >
              <ArrowLeft aria-hidden="true" className="h-4 w-4" />
              {back.label}
            </Link>
            <LogoutButton />
          </>
        }
      />
      <main className="mx-auto w-full max-w-screen-xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}
