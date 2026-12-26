import { AppHeader } from '@/components/layout/AppHeader';
import { AuthForm } from '@/features/auth/components/AuthForm';

interface LoginPageProps {
  searchParams: Promise<{ next?: string; error?: string; notice?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { next, error, notice } = await searchParams;

  return (
    <div className="min-h-dvh bg-[var(--bg-page)]">
      <AppHeader />
      <main className="mx-auto flex w-full max-w-screen-xl items-center justify-center px-4 py-10 sm:px-6 sm:py-16">
        <AuthForm
          mode="login"
          nextPath={next}
          error={error ? 'লিংকটি কাজ করেনি। আবার লগইন করুন।' : undefined}
          notice={notice === 'account-deleted' ? 'আপনার অ্যাকাউন্ট মুছে ফেলা হয়েছে।' : undefined}
        />
      </main>
    </div>
  );
}
