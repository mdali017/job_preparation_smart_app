import { AppHeader } from '@/components/layout/AppHeader';
import { ForgotPasswordForm } from '@/features/auth/components/ForgotPasswordForm';

interface ForgotPasswordPageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function ForgotPasswordPage({ searchParams }: ForgotPasswordPageProps) {
  const { error } = await searchParams;

  return (
    <div className="min-h-dvh bg-[var(--bg-page)]">
      <AppHeader />
      <main className="mx-auto flex w-full max-w-screen-xl justify-center px-4 py-10 sm:px-6 sm:py-16">
        <ForgotPasswordForm linkFailed={Boolean(error)} />
      </main>
    </div>
  );
}
