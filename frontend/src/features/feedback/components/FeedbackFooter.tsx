'use client';

import { useState, type FormEvent } from 'react';
import { usePathname } from 'next/navigation';
import { MessageSquare } from 'lucide-react';
import { Button, ErrorNote, LABEL, TEXT_AREA } from '@/components/ui/formControls';
import { errorText } from '@/lib/backendQuery';
import { useSendFeedbackMutation } from '../api/feedbackApi';

/** At the end of every page, where it never covers a question or a button. */
export function FeedbackFooter() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [send, { isLoading, isSuccess, error, reset }] = useSendFeedbackMutation();

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const result = await send({ message: message.trim(), pageUrl: pathname });
    if (!result.error) setMessage('');
  }

  return (
    <footer className="mx-auto w-full max-w-screen-xl px-4 pb-24 pt-4 sm:px-6 lg:pb-6">
      {open ? (
        <form onSubmit={handleSubmit} className="max-w-xl space-y-3">
          <label className="block">
            <span className={LABEL}>কী সমস্যা পেলেন, বা কী হলে ভালো হতো?</span>
            <textarea
              required
              rows={3}
              maxLength={2000}
              value={message}
              onChange={(event) => {
                setMessage(event.target.value);
                if (isSuccess || error) reset();
              }}
              className={TEXT_AREA}
            />
          </label>
          <ErrorNote>{error ? errorText(error) : null}</ErrorNote>
          <div className="flex items-center gap-2">
            <Button type="submit" look="primary" busy={isLoading} disabled={!message.trim()}>
              পাঠান
            </Button>
            <Button onClick={() => setOpen(false)}>বন্ধ করুন</Button>
            {isSuccess ? (
              <p role="status" className="text-sm font-medium text-[var(--color-success)]">
                ধন্যবাদ, পেয়েছি।
              </p>
            ) : null}
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--color-primary-hover)]"
        >
          <MessageSquare aria-hidden="true" className="h-4 w-4" />
          মতামত দিন
        </button>
      )}
    </footer>
  );
}
