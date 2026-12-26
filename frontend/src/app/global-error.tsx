'use client';

import { useEffect } from 'react';
import { reportError } from '@/lib/reportError';

/** Only when the frame around every page breaks, so it can use nothing from that frame. */
export default function GlobalErrorPage({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => reportError(error), [error]);

  return (
    <html lang="bn">
      <body style={{ fontFamily: 'sans-serif', padding: '4rem 1rem', textAlign: 'center' }}>
        <h1>কিছু একটা সমস্যা হয়েছে</h1>
        <p>পাতাটি আবার খুলে দেখুন।</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{ minHeight: 44, padding: '0 1.25rem', fontSize: 16 }}
        >
          আবার খুলুন
        </button>
      </body>
    </html>
  );
}
