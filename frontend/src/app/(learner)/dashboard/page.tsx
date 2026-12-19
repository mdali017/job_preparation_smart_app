import Link from 'next/link';
import { redirect } from 'next/navigation';
import { BookOpen, CalendarCheck2, Flame, ShieldCheck, Target } from 'lucide-react';
import { AppHeader } from '@/components/layout/AppHeader';
import { LogoutButton } from '@/features/auth/components/LogoutButton';
import { canAccessAdminRoute } from '@/features/auth/utils/roleGuard';
import { getSupabasePublicEnv } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  if (!getSupabasePublicEnv().isConfigured) {
    redirect('/login?next=/dashboard');
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login?next=/dashboard');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, full_name, role, target_exam, daily_goal')
    .eq('id', user.id)
    .single();

  const { data: subjects } = await supabase
    .from('subjects')
    .select('id, slug, name_bn, name_en')
    .order('sort_order', { ascending: true });

  const displayName = profile?.full_name || user.email?.split('@')[0] || 'শিক্ষার্থী';
  const isStaff = canAccessAdminRoute(profile?.role);

  return (
    <div className="min-h-dvh bg-[var(--bg-page)]">
      <AppHeader
        rightSlot={
          <>
            {isStaff ? (
              <Link
                href="/admin"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-3.5 text-sm font-semibold text-[var(--color-primary-active)] hover:bg-[var(--color-primary-tint)]"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>অ্যাডমিন প্যানেল</span>
              </Link>
            ) : null}
            <LogoutButton />
          </>
        }
      />

      <main className="mx-auto w-full max-w-screen-xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold leading-[1.3] text-[var(--text-primary)] md:text-[2rem]">
              স্বাগতম, {displayName}
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              দৈনিক লক্ষ্য: <span className="font-semibold tabular-nums">{profile?.daily_goal ?? 10}</span>টি প্রশ্ন
              {profile?.target_exam ? ` • লক্ষ্য পরীক্ষা: ${profile.target_exam.toUpperCase()}` : ''}
            </p>
          </div>
        </div>

        <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 sm:gap-5">
          <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[var(--text-secondary)]">আজকের টাস্ক</span>
              <CalendarCheck2 className="h-5 w-5 text-[var(--color-primary)]" />
            </div>
            <p className="mt-2 text-lg font-semibold text-[var(--text-primary)]">
              <span className="tabular-nums">{profile?.daily_goal ?? 10}</span>টি প্রশ্নের ডেইলি সেট
            </p>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Phase 4-এ স্বয়ংক্রিয় ডেইলি টাস্ক জেনারেটর যুক্ত হবে।
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[var(--text-secondary)]">ধারাবাহিক স্ট্রিক</span>
              <Flame className="h-5 w-5 text-amber-600" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[var(--text-primary)]">০ দিন</p>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              প্রতিদিন টাস্ক শেষ করলে আপনার স্ট্রিক বাড়বে।
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[var(--text-secondary)]">ভূমিকা</span>
              <Target className="h-5 w-5 text-[var(--color-accent-teal)]" />
            </div>
            <p className="mt-2 text-lg font-semibold capitalize text-[var(--text-primary)]">
              {profile?.role ?? 'learner'}
            </p>
            <p className="mt-1 text-sm text-[var(--text-muted)]">{user.email}</p>
          </div>
        </section>

        <section className="mt-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold leading-[1.35] text-[var(--text-primary)] md:text-2xl">
              বিষয়সমূহ
            </h2>
            <Link
              href="/articles"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-4 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)]"
            >
              <BookOpen className="h-4 w-4" />
              টপিক নোট পড়ুন
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 sm:gap-4">
            {(subjects ?? []).map((subject) => (
              <div
                key={subject.id}
                className="flex items-start gap-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-xs"
              >
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                  <BookOpen className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">
                    {subject.name_bn}
                  </h3>
                  {subject.name_en ? (
                    <p className="text-xs text-[var(--text-muted)]">{subject.name_en}</p>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
