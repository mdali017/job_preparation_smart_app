import Link from 'next/link';
import { ShieldX } from 'lucide-react';
import { AppHeader } from '@/components/layout/AppHeader';

export default function ForbiddenPage() {
  return (
    <div className="min-h-dvh bg-[var(--bg-page)]">
      <AppHeader />
      <main className="mx-auto flex w-full max-w-screen-xl items-center justify-center px-4 py-14 sm:px-6">
        <div className="w-full max-w-md rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 text-center shadow-xs sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-error-bg)] text-[var(--color-error)]">
            <ShieldX className="h-6 w-6" />
          </div>
          <p className="mt-4 font-mono text-sm font-semibold tabular-nums text-[var(--color-error)]">
            HTTP 403
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
            প্রবেশাধিকার সংরক্ষিত
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            দুঃখিত, এই অ্যাডমিন পেজে প্রবেশ করার অনুমতি আপনার অ্যাকাউন্টে নেই।
          </p>
          <div className="mt-6">
            <Link
              href="/dashboard"
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)] sm:w-auto"
            >
              ড্যাশবোর্ডে ফিরে যান
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
