'use client';

import { useState } from 'react';
import { ClipboardCheck, Copy, ExternalLink, Sparkles } from 'lucide-react';
import { errorText } from '@/lib/backendQuery';
import {
  useGetImportSetupQuery,
  usePasteExtractionMutation,
  useProcessImportMutation,
} from '../api/importsApi';
import type { ImportPage, ImportRow } from '../types/imports.types';
import { Button, buttonClass, CARD, ErrorNote, LABEL, TEXT_AREA } from '@/components/ui/formControls';

interface ReadPagePanelProps {
  imp: ImportRow;
  page: ImportPage;
}

/** Two free ways to get text out of a page: Gemini with a free key, or any AI chat by hand. */
export function ReadPagePanel({ imp, page }: ReadPagePanelProps) {
  const { data: setup } = useGetImportSetupQuery();
  const [processImport, processState] = useProcessImportMutation();
  const [paste, pasteState] = usePasteExtractionMutation();
  const [text, setText] = useState('');
  const [copied, setCopied] = useState<boolean | null>(null);
  const isRead = page.status === 'done';

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(setup?.prompts[imp.source_type] ?? '');
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  async function handlePaste() {
    const result = await paste({ importId: imp.id, pageNo: page.page_no, text });
    if (!result.error) setText('');
  }

  const error = processState.error ?? pasteState.error;

  return (
    <details open={!isRead} className={CARD}>
      <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold text-[var(--text-primary)]">
        {isRead ? 'পাতাটি আবার পড়ান' : 'পাতাটি পড়ান'}
      </summary>
      <div className="mt-3 space-y-5">
        {isRead ? (
          <p className="text-sm text-[var(--color-warning)]">
            আবার পড়ালে এই পাতার অপ্রকাশিত নোট ও প্রশ্ন নতুন করে তৈরি হবে। প্রকাশিতগুলো থাকবে।
          </p>
        ) : null}

        <div className="space-y-2">
          <h3 className="font-semibold text-[var(--text-primary)]">উপায় ১: জেমিনি</h3>
          {setup?.gemini_configured ? (
            <Button
              look="primary"
              busy={processState.isLoading}
              onClick={() => void processImport({ importId: imp.id, pageNo: page.page_no })}
            >
              <Sparkles aria-hidden="true" className="h-4 w-4" />
              জেমিনি দিয়ে পড়ুন
            </Button>
          ) : (
            <p className="text-sm text-[var(--text-secondary)]">
              ফ্রি API key এখনো বসানো হয়নি। key-টি <code>backend/.env</code> ফাইলে{' '}
              <code>GEMINI_API_KEY=</code> এর পরে লিখে ব্যাকএন্ড আবার চালু করুন।
            </p>
          )}
        </div>

        <div className="space-y-3">
          <h3 className="font-semibold text-[var(--text-primary)]">উপায় ২: যেকোনো ফ্রি AI চ্যাট</h3>
          <p className="text-sm text-[var(--text-secondary)]">
            নির্দেশনা কপি করে AI চ্যাটে দিন, সাথে এই পাতার ছবিটি দিন। তারপর AI-এর পুরো উত্তর নিচে পেস্ট করুন।
          </p>
          <div className="flex flex-wrap gap-2">
            <Button disabled={!setup} onClick={handleCopy}>
              {copied ? (
                <ClipboardCheck aria-hidden="true" className="h-4 w-4" />
              ) : (
                <Copy aria-hidden="true" className="h-4 w-4" />
              )}
              {copied ? 'কপি হয়েছে' : 'নির্দেশনা কপি করুন'}
            </Button>
            {page.image_url ? (
              <a href={page.image_url} target="_blank" rel="noreferrer" className={buttonClass()}>
                <ExternalLink aria-hidden="true" className="h-4 w-4" />
                ছবি খুলুন
              </a>
            ) : null}
          </div>
          {copied === false ? (
            <label className="block">
              <span className={LABEL}>ব্রাউজার কপি করতে দেয়নি। এখান থেকে নিজে কপি করুন।</span>
              <textarea
                readOnly
                rows={5}
                value={setup?.prompts[imp.source_type] ?? ''}
                className={TEXT_AREA}
              />
            </label>
          ) : null}
          <label className="block">
            <span className={LABEL}>AI-এর উত্তর</span>
            <textarea
              value={text}
              rows={5}
              spellCheck={false}
              onChange={(event) => setText(event.target.value)}
              className={TEXT_AREA}
            />
          </label>
          <Button
            look="primary"
            busy={pasteState.isLoading}
            disabled={text.trim().length < 2}
            onClick={handlePaste}
          >
            {pasteState.isLoading ? 'সাজানো হচ্ছে' : 'নোট ও প্রশ্ন তৈরি করুন'}
          </Button>
        </div>
        <ErrorNote>{error ? errorText(error) : null}</ErrorNote>
      </div>
    </details>
  );
}
