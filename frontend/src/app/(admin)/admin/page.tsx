import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  BookOpen,
  Copy,
  FileUp,
  Flag,
  FolderTree,
  ListChecks,
  MessageSquare,
  ShieldAlert,
} from 'lucide-react';
import { AppHeader } from '@/components/layout/AppHeader';
import { LogoutButton } from '@/features/auth/components/LogoutButton';
import { canAccessAdminRoute } from '@/features/auth/utils/roleGuard';
import { getSupabasePublicEnv } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const ADMIN_SECTIONS = [
  {
    href: '/admin/taxonomy',
    icon: FolderTree,
    title: 'ট্যাক্সোনমি ম্যানেজার',
    description: 'পরীক্ষা, সিলেবাস, বিষয় ও টপিক পরিচালনা করুন (Phase 1)।',
  },
  {
    href: '/admin/questions',
    icon: ListChecks,
    title: 'প্রশ্ন ব্যাংক ও যাচাই',
    description: 'প্রশ্ন তৈরি, এডিট, স্ট্যাটাস পরিবর্তন এবং অডিট লগ দেখুন (Phase 1)।',
  },
  {
    href: '/admin/imports',
    icon: FileUp,
    title: 'ছবি থেকে নোট ও প্রশ্ন',
    description: 'বইয়ের পাতা বা প্রশ্নপত্রের ছবি দিন, তারপর তৈরি নোট ও প্রশ্ন মিলিয়ে প্রকাশ করুন।',
  },
  {
    href: '/admin/duplicates',
    icon: Copy,
    title: 'একই রকম প্রশ্ন',
    description: 'অন্য ভাষায় লেখা একই প্রশ্ন মিলিয়ে এক করুন, অথবা আলাদা বলে রাখুন।',
  },
  {
    href: '/admin/notes',
    icon: BookOpen,
    title: 'টপিক নোট',
    description: 'টপিকের নোট লিখুন বা বদলান। প্রকাশিত প্রশ্ন থেকে AI খসড়াও বানাতে পারবেন।',
  },
  {
    href: '/admin/reports',
    icon: Flag,
    title: 'ভুলের রিপোর্ট',
    description: 'শিক্ষার্থীরা যেসব প্রশ্নে ভুল পেয়েছেন, সেগুলো দেখে ঠিক করুন।',
  },
  {
    href: '/admin/feedback',
    icon: MessageSquare,
    title: 'মতামত',
    description: 'শিক্ষার্থী ও টেস্টারদের পাঠানো মতামত পড়ুন।',
  },
] as const;

export default async function AdminHomePage() {
  if (!getSupabasePublicEnv().isConfigured) {
    redirect('/login?next=/admin');
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login?next=/admin');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, role')
    .eq('id', user.id)
    .single();

  if (!canAccessAdminRoute(profile?.role)) {
    redirect('/403');
  }

  return (
    <div className="min-h-dvh bg-[var(--bg-page)]">
      <AppHeader
        rightSlot={
          <>
            <Link
              href="/dashboard"
              className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
            >
              লার্নার ড্যাশবোর্ড
            </Link>
            <LogoutButton />
          </>
        }
      />

      <main className="mx-auto w-full max-w-screen-xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-primary-soft)] px-3 py-1 text-xs font-semibold text-[var(--color-primary-active)]">
              <ShieldAlert className="h-3.5 w-3.5" />
              ভূমিকা: {profile?.role}
            </span>
            <h1 className="mt-2 text-2xl font-bold leading-[1.3] text-[var(--text-primary)] md:text-[2rem]">
              অ্যাডমিন ও এডিটর কন্ট্রোল প্যানেল
            </h1>
          </div>
        </div>

        <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 sm:gap-5">
          {ADMIN_SECTIONS.map((section) => {
            const Icon = section.icon;
            return (
              <Link
                key={section.href}
                href={section.href}
                className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xs transition-colors hover:border-[var(--color-primary-border)] hover:bg-[var(--color-primary-soft)]/30"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                  <Icon className="h-5 w-5" />
                </span>
                <h2 className="mt-4 text-lg font-semibold text-[var(--text-primary)]">
                  {section.title}
                </h2>
                <p className="mt-1.5 text-sm text-[var(--text-secondary)]">{section.description}</p>
              </Link>
            );
          })}
        </section>
      </main>
    </div>
  );
}
