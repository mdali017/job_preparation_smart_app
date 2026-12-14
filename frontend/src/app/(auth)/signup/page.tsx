import { AppHeader } from '@/components/layout/AppHeader';
import { AuthForm } from '@/features/auth/components/AuthForm';

interface SignupPageProps {
  searchParams: Promise<{ next?: string }>;
}

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const { next } = await searchParams;

  return (
    <div className="min-h-dvh bg-[var(--bg-page)]">
      <AppHeader />
      <main className="mx-auto flex w-full max-w-screen-xl items-center justify-center px-4 py-10 sm:px-6 sm:py-16">
        <AuthForm mode="signup" nextPath={next} />
      </main>
    </div>
  );
}
