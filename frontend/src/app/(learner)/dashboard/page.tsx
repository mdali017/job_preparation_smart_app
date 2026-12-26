import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  BookOpen,
  ChevronRight,
  ClipboardList,
  ListChecks,
  Settings,
  ShieldCheck,
  Target,
  TrendingUp,
} from 'lucide-react';
import { AppHeader } from '@/components/layout/AppHeader';
import { buttonClass, CARD } from '@/components/ui/formControls';
import { LogoutButton } from '@/features/auth/components/LogoutButton';
import { canAccessAdminRoute } from '@/features/auth/utils/roleGuard';
import { DailyTaskCards } from '@/features/daily-tasks/components/DailyTaskCards';
import { DailyChart } from '@/features/progress/components/DailyChart';
import { StudyTotals } from '@/features/progress/components/LearnerTotals';
import { toBanglaNumber } from '@/lib/banglaNumber';
import { formatBanglaDate } from '@/lib/date';
import { getSupabasePublicEnv } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const SHORTCUTS = [
  { href: '/practice', label: 'প্র্যাকটিস', icon: ListChecks },
  { href: '/tests', label: 'টেস্ট', icon: ClipboardList },
  { href: '/articles', label: 'টপিক নোট', icon: BookOpen },
  { href: '/plans', label: 'ফোকাস প্ল্যান', icon: Target },
  { href: '/progress', label: 'অগ্রগতি', icon: TrendingUp },
] as const;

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

  const [{ data: profile }, { data: allSubjects }, { data: exams }, { data: syllabi }] =
    await Promise.all([
      supabase
        .from('profiles')
        .select('id, full_name, role, target_exam, exam_date, daily_goal')
        .eq('id', user.id)
        .single(),
      supabase.from('subjects').select('id, name_bn').order('sort_order', { ascending: true }),
      supabase.from('exams').select('id, slug, name_bn'),
      supabase.from('exam_syllabi').select('exam_id, subject_id'),
    ]);

  const exam = exams?.find((e) => e.slug === profile?.target_exam);
  const inExam = new Set(
    (syllabi ?? []).filter((s) => s.exam_id === exam?.id).map((s) => s.subject_id)
  );
  const subjects = (allSubjects ?? []).filter((s) => inExam.size === 0 || inExam.has(s.id));
  const displayName = profile?.full_name || user.email?.split('@')[0] || 'শিক্ষার্থী';

  return (
    <div className="min-h-dvh bg-[var(--bg-page)]">
      <AppHeader
        rightSlot={
          <>
            {canAccessAdminRoute(profile?.role) ? (
              <Link
                href="/admin"
                aria-label="অ্যাডমিন প্যানেল"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-3 text-sm font-semibold text-[var(--color-primary-active)] hover:bg-[var(--color-primary-tint)]"
              >
                <ShieldCheck aria-hidden="true" className="h-4 w-4" />
                <span className="hidden sm:inline">অ্যাডমিন প্যানেল</span>
              </Link>
            ) : null}
            <Link
              href="/settings"
              aria-label="সেটিংস"
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
            >
              <Settings aria-hidden="true" className="h-5 w-5" />
            </Link>
            <LogoutButton />
          </>
        }
      />

      <main className="mx-auto w-full max-w-screen-xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <header>
          <h1 className="text-2xl font-bold leading-[1.3] text-[var(--text-primary)] md:text-[2rem]">
            স্বাগতম, {displayName}
          </h1>
          <p className="mt-1 text-base text-[var(--text-secondary)]">
            {exam ? `${exam.name_bn}, ` : ''}দিনে {toBanglaNumber(profile?.daily_goal ?? 10)}টি প্রশ্ন
            {profile?.exam_date ? `, পরীক্ষা ${formatBanglaDate(profile.exam_date)}` : ''}
          </p>
        </header>

        {profile && !profile.target_exam ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] p-4">
            <p className="text-base text-[var(--text-primary)]">
              কোন পরীক্ষা দেবেন জানালে প্রতিদিনের প্রশ্ন সেই সিলেবাস থেকে আসবে।
            </p>
            <Link href="/onboarding" className={buttonClass('primary')}>
              পরীক্ষা বেছে নিন
            </Link>
          </div>
        ) : null}

        <StudyTotals />

        <DailyTaskCards />

        <DailyChart goal={profile?.daily_goal ?? 10} />

        <nav aria-label="পড়াশোনা" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {SHORTCUTS.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={`${CARD} flex flex-col items-center gap-2 text-center text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--color-primary-border)] sm:text-base`}
            >
              <Icon aria-hidden="true" className="h-6 w-6 text-[var(--color-primary)]" />
              {label}
            </Link>
          ))}
        </nav>

        <section>
          <h2 className="text-lg font-semibold leading-[1.35] text-[var(--text-primary)] md:text-2xl">
            {exam ? `${exam.name_bn}: বিষয়গুলো` : 'বিষয়গুলো'}
          </h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {subjects.map((subject) => (
              <li key={subject.id}>
                <Link
                  href={`/practice?subject=${subject.id}`}
                  className="flex min-h-[56px] items-center gap-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-base font-semibold text-[var(--text-primary)] shadow-xs hover:border-[var(--color-primary-border)]"
                >
                  <span className="flex-1">{subject.name_bn}</span>
                  <ChevronRight aria-hidden="true" className="h-5 w-5 text-[var(--text-muted)]" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
