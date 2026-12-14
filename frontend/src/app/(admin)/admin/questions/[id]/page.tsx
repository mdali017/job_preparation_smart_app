import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AppHeader } from '@/components/layout/AppHeader';
import { LogoutButton } from '@/features/auth/components/LogoutButton';
import { canAccessAdminRoute } from '@/features/auth/utils/roleGuard';
import { QuestionEditorForm } from '@/features/questions/components/QuestionEditorForm';
import { getSupabasePublicEnv } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

interface AdminEditQuestionPageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminEditQuestionPage({ params }: AdminEditQuestionPageProps) {
  const { id } = await params;

  if (!getSupabasePublicEnv().isConfigured) {
    redirect(`/login?next=/admin/questions/${id}`);
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=/admin/questions/${id}`);
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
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
              href="/admin/questions"
              className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
            >
              প্রশ্ন তালিকা
            </Link>
            <LogoutButton />
          </>
        }
      />
      <main className="mx-auto w-full max-w-screen-xl px-4 py-6 sm:px-6 sm:py-8">
        <QuestionEditorForm questionId={id} />
      </main>
    </div>
  );
}
