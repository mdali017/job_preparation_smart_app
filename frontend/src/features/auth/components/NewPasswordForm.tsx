'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Button, CARD, ErrorNote, FIELD, LABEL } from '@/components/ui/formControls';
import { createClient } from '@/lib/supabase/client';
import { useHydrated } from '@/lib/useHydrated';

const MIN_LENGTH = 8;
const ERRORS: Record<string, string> = {
  same_password: 'এটি আগের পাসওয়ার্ডটিই। নতুন একটি দিন।',
  weak_password: 'পাসওয়ার্ডটি সহজে অনুমান করা যায়। অন্য একটি দিন।',
  reauthentication_needed:
    'অনেক আগে লগইন করেছেন। লগআউট করে "পাসওয়ার্ড ভুলে গেছেন?" থেকে নতুন লিংক নিন।',
};

export function NewPasswordForm() {
  const router = useRouter();
  const hydrated = useHydrated();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const password = String(fields.get('password'));
    if (password.length < MIN_LENGTH) return setError('পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।');
    if (password !== fields.get('again')) return setError('দুটি পাসওয়ার্ড মিলছে না।');
    setError(null);
    setBusy(true);
    try {
      const { auth } = createClient();
      const { error: failure } = await auth.updateUser({ password });
      if (failure) {
        setError(ERRORS[failure.code ?? ''] ?? 'পাসওয়ার্ড বদলানো যায়নি। আবার চেষ্টা করুন।');
        return;
      }
      // Whoever knew the old password must not stay signed in somewhere else.
      await auth.signOut({ scope: 'others' });
      router.push('/dashboard');
      router.refresh();
    } catch {
      setError('সংযোগ পাওয়া যাচ্ছে না। ইন্টারনেট দেখে আবার চেষ্টা করুন।');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className={`${CARD} mx-auto w-full max-w-md space-y-4`}>
      <h1 className="text-2xl font-bold leading-[1.3] text-[var(--text-primary)]">
        নতুন পাসওয়ার্ড দিন
      </h1>
      <ErrorNote>{error}</ErrorNote>
      <label className="block">
        <span className={LABEL}>নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)</span>
        <input
          type="password"
          name="password"
          required
          autoComplete="new-password"
          className={FIELD}
        />
      </label>
      <label className="block">
        <span className={LABEL}>আবার লিখুন</span>
        <input
          type="password"
          name="again"
          required
          autoComplete="new-password"
          className={FIELD}
        />
      </label>
      <Button type="submit" look="primary" busy={busy} disabled={!hydrated}>
        পাসওয়ার্ড বদলান
      </Button>
    </form>
  );
}
