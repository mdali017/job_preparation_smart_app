'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, LogIn, UserPlus } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useHydrated } from '@/lib/useHydrated';
import { getSafeRedirectPath } from '../utils/roleGuard';

const SIGN_UP_ERRORS: Record<string, string> = {
  user_already_exists: 'এই ইমেইলে আগে থেকেই অ্যাকাউন্ট আছে। লগইন করুন।',
  weak_password: 'পাসওয়ার্ডটি সহজে অনুমান করা যায়। অন্য একটি দিন।',
  email_address_invalid: 'ইমেইল ঠিকানাটি সঠিক নয়।',
  over_email_send_rate_limit: 'একটু আগেই ইমেইল পাঠানো হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
};

interface AuthFormProps {
  mode: 'login' | 'signup';
  nextPath?: string;
  /** What to say on arrival, e.g. after a link that no longer works. */
  error?: string;
  notice?: string;
}

export function AuthForm({ mode, nextPath, error: initialError, notice }: AuthFormProps) {
  const router = useRouter();
  const hydrated = useHydrated();
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(initialError ?? null);
  const [infoMessage, setInfoMessage] = useState<string | null>(notice ?? null);

  const isSignup = mode === 'signup';
  const safeNext = getSafeRedirectPath(nextPath, isSignup ? '/onboarding' : '/dashboard');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    // Read from the page itself: browsers may fill these in before React is listening.
    const fields = new FormData(event.currentTarget);
    const email = String(fields.get('email')).trim();
    const password = String(fields.get('password'));

    if (!email || !password) {
      setErrorMessage('ইমেইল এবং পাসওয়ার্ড দিন।');
      return;
    }

    if (isSignup && password.length < 8) {
      setErrorMessage('পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।');
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();

      if (isSignup) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: String(fields.get('full_name')).trim() || undefined,
            },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
          },
        });

        if (error) {
          setErrorMessage(
            SIGN_UP_ERRORS[error.code ?? ''] ?? 'অ্যাকাউন্ট খোলা যায়নি। একটু পরে আবার চেষ্টা করুন।'
          );
          return;
        }

        if (data.session) {
          router.push(safeNext);
          router.refresh();
          return;
        }

        setInfoMessage('আপনার ইমেইলে একটি নিশ্চিতকরণ লিংক পাঠানো হয়েছে। ইমেইল যাচাই করে লগইন করুন।');
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({ email, password });

      if (error) {
        setErrorMessage('ইমেইল বা পাসওয়ার্ড সঠিক নয়।');
        return;
      }

      router.push(safeNext);
      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'লগইন সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।'
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setErrorMessage(null);
    setGoogleLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
        },
      });
      if (error) {
        setErrorMessage('গুগল লগইন শুরু করা যায়নি।');
        setGoogleLoading(false);
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'গুগল লগইন শুরু করা যায়নি।'
      );
      setGoogleLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-7 shadow-xs">
      <div className="mb-6">
        <span className="inline-flex items-center rounded-full bg-[var(--color-primary-soft)] px-3 py-1 text-xs font-semibold text-[var(--color-primary-active)]">
          বাংলাদেশ চাকরি প্রস্তুতি
        </span>
        <h1 className="mt-3 text-2xl md:text-[2rem] font-bold leading-[1.3] text-[var(--text-primary)]">
          {isSignup ? 'নতুন অ্যাকাউন্ট খুলুন' : 'আপনার অ্যাকাউন্টে লগইন করুন'}
        </h1>
        <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
          {isSignup
            ? 'প্রতিদিনের অনুশীলন, মক টেস্ট ও প্রগ্রেস ট্র্যাক করতে নিবন্ধন করুন।'
            : 'বিগত প্রশ্ন, ডেইলি টাস্ক এবং মডেল টেস্ট চালিয়ে যেতে প্রবেশ করুন।'}
        </p>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-300 bg-[var(--color-error-bg)] px-4 py-3 text-sm font-medium text-[var(--color-error)]"
        >
          {errorMessage}
        </div>
      ) : null}

      {infoMessage ? (
        <div
          role="status"
          className="mb-4 rounded-lg border border-emerald-200 bg-[var(--color-primary-soft)] px-4 py-3 text-sm font-medium text-[var(--color-primary-active)]"
        >
          {infoMessage}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {isSignup ? (
          <div>
            <label
              htmlFor="full_name"
              className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]"
            >
              আপনার পূর্ণ নাম
            </label>
            <input
              id="full_name"
              name="full_name"
              type="text"
              autoComplete="name"
              placeholder="যেমন: তানভীর আহমেদ"
              className="w-full min-h-[44px] rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-3.5 py-2.5 text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--color-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
            />
          </div>
        ) : null}

        <div>
          <label
            htmlFor="email"
            className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]"
          >
            ইমেইল ঠিকানা
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="name@example.com"
            className="w-full min-h-[44px] rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-3.5 py-2.5 text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--color-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]"
          >
            পাসওয়ার্ড
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            required
            placeholder={isSignup ? 'কমপক্ষে ৮ অক্ষর' : 'আপনার পাসওয়ার্ড'}
            className="w-full min-h-[44px] rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-3.5 py-2.5 text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--color-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
          />
        </div>

        {isSignup ? null : (
          <Link
            href="/forgot-password"
            className="-my-2 inline-flex min-h-[44px] items-center text-sm font-semibold text-[var(--color-primary-hover)] hover:underline"
          >
            পাসওয়ার্ড ভুলে গেছেন?
          </Link>
        )}

        <button
          type="submit"
          disabled={loading || !hydrated}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-base font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)] active:bg-[var(--color-primary-active)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : isSignup ? (
            <UserPlus className="h-5 w-5" />
          ) : (
            <LogIn className="h-5 w-5" />
          )}
          <span>{isSignup ? 'নিবন্ধন করুন' : 'লগইন করুন'}</span>
        </button>
      </form>

      <div className="my-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-[var(--border-default)]" />
        <span className="text-xs font-medium text-[var(--text-muted)]">অথবা</span>
        <div className="h-px flex-1 bg-[var(--border-default)]" />
      </div>

      <button
        type="button"
        onClick={handleGoogleLogin}
        disabled={googleLoading}
        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-2.5 text-[15px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-muted)] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {googleLoading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
        )}
        <span>গুগল দিয়ে চালিয়ে যান</span>
      </button>

      <p className="mt-5 text-center text-sm text-[var(--text-secondary)]">
        {isSignup ? 'ইতিমধ্যে অ্যাকাউন্ট আছে? ' : 'নতুন ব্যবহারকারী? '}
        <Link
          href={isSignup ? '/login' : '/signup'}
          className="font-semibold text-[var(--color-primary-hover)] hover:underline"
        >
          {isSignup ? 'লগইন করুন' : 'নতুন অ্যাকাউন্ট খুলুন'}
        </Link>
      </p>
      <p className="mt-3 text-center text-xs text-[var(--text-muted)]">
        চালিয়ে গেলে আপনি{' '}
        <Link href="/terms" className="underline hover:text-[var(--text-primary)]">
          ব্যবহারের শর্ত
        </Link>{' '}
        ও{' '}
        <Link href="/privacy" className="underline hover:text-[var(--text-primary)]">
          গোপনীয়তা নীতি
        </Link>{' '}
        মেনে নিচ্ছেন।
      </p>
    </div>
  );
}
