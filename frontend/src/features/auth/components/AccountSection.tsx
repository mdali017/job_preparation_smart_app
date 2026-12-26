'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button, buttonClass, CARD, ErrorNote } from '@/components/ui/formControls';
import { errorText } from '@/lib/backendQuery';
import { createClient } from '@/lib/supabase/client';
import { useDeleteMyAccountMutation, useGetMyProfileQuery } from '../api/authApi';

/** Password and the way out, below the study goal in the settings. */
export function AccountSection() {
  const { data: profile } = useGetMyProfileQuery();
  const [deleteAccount, { isLoading, error }] = useDeleteMyAccountMutation();
  const [open, setOpen] = useState(false);
  const [understood, setUnderstood] = useState(false);

  async function handleDelete() {
    const result = await deleteAccount();
    if (result.error) return;
    await createClient().auth.signOut({ scope: 'local' });
    // A full load also drops everything this tab still remembers about the account.
    window.location.assign('/login?notice=account-deleted');
  }

  if (!profile) return null;
  return (
    <div className="mx-auto mt-5 max-w-2xl space-y-5">
      <section className={`${CARD} flex flex-wrap items-center justify-between gap-3`}>
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">পাসওয়ার্ড</h2>
        <Link href="/reset-password" className={buttonClass()}>
          পাসওয়ার্ড বদলান
        </Link>
      </section>

      {/* Staff leave through another admin, so that the last one cannot lock everybody out. */}
      {profile.role === 'learner' ? (
        <section className={`${CARD} space-y-3`}>
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">অ্যাকাউন্ট মুছে ফেলা</h2>
          {open ? (
            <>
              <p className="text-base text-[var(--text-secondary)]">
                আপনার নাম, ইমেইল, সব উত্তর, টেস্টের ফল, বুকমার্ক ও প্ল্যান চিরতরে মুছে যাবে।
              </p>
              <label className="flex min-h-[44px] items-center gap-3 text-base text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={understood}
                  onChange={(event) => setUnderstood(event.target.checked)}
                  className="h-5 w-5 accent-[var(--color-primary)]"
                />
                বুঝেছি, এগুলো আর ফেরত আসবে না
              </label>
              <ErrorNote>{error ? errorText(error, 'অ্যাকাউন্ট মোছা যায়নি।') : null}</ErrorNote>
              <div className="flex flex-wrap gap-2">
                <Button
                  look="danger"
                  busy={isLoading}
                  disabled={!understood}
                  onClick={() => void handleDelete()}
                >
                  চিরতরে মুছে ফেলুন
                </Button>
                <Button onClick={() => setOpen(false)}>থাক</Button>
              </div>
            </>
          ) : (
            <Button look="danger" onClick={() => setOpen(true)}>
              অ্যাকাউন্ট মুছুন
            </Button>
          )}
        </section>
      ) : null}
    </div>
  );
}
