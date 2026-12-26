'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Button, CARD, ErrorNote, FIELD, LABEL } from '@/components/ui/formControls';
import { createClient } from '@/lib/supabase/client';
import { useHydrated } from '@/lib/useHydrated';

const ERRORS: Record<string, string> = {
  over_email_send_rate_limit: 'একটু আগেই ইমেইল পাঠানো হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
  over_request_rate_limit: 'অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
  email_address_invalid: 'ইমেইল ঠিকানাটি সঠিক নয়।',
  validation_failed: 'ইমেইল ঠিকানাটি সঠিক নয়।',
};

/** Sends the link that opens /reset-password. */
export function ForgotPasswordForm({ linkFailed = false }: { linkFailed?: boolean }) {
  const hydrated = useHydrated();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(
    linkFailed ? 'লিংকটির মেয়াদ শেষ, অথবা এটি আগে ব্যবহার হয়েছে। নতুন একটি লিংক নিন।' : null
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get('email')).trim();
    setError(null);
    setBusy(true);
    try {
      const { error: failure } = await createClient().auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      if (failure) setError(ERRORS[failure.code ?? ''] ?? 'লিংক পাঠানো যায়নি। আবার চেষ্টা করুন।');
      else setSent(true);
    } catch {
      setError('সংযোগ পাওয়া যাচ্ছে না। ইন্টারনেট দেখে আবার চেষ্টা করুন।');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`${CARD} w-full max-w-md space-y-4`}>
      <h1 className="text-2xl font-bold leading-[1.3] text-[var(--text-primary)]">
        পাসওয়ার্ড ভুলে গেছেন?
      </h1>
      {sent ? (
        // The same words whether or not the account exists, so nobody can test addresses here.
        <p role="status" className="text-base text-[var(--text-primary)]">
          এই ইমেইলে অ্যাকাউন্ট থাকলে একটি লিংক পাঠানো হয়েছে। এই ফোন বা কম্পিউটারের একই ব্রাউজারে
          লিংকটি খুলুন। না পেলে স্প্যাম ফোল্ডার দেখুন।
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="text-base text-[var(--text-secondary)]">
            ইমেইল দিন, নতুন পাসওয়ার্ড দেওয়ার লিংক পাঠাব।
          </p>
          <ErrorNote>{error}</ErrorNote>
          <label className="block">
            <span className={LABEL}>ইমেইল ঠিকানা</span>
            <input
              type="email"
              name="email"
              required
              autoComplete="email"
              placeholder="name@example.com"
              className={FIELD}
            />
          </label>
          <Button type="submit" look="primary" busy={busy} disabled={!hydrated}>
            লিংক পাঠান
          </Button>
        </form>
      )}
      <Link
        href="/login"
        className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[var(--color-primary-hover)] hover:underline"
      >
        লগইনে ফিরে যান
      </Link>
    </div>
  );
}
