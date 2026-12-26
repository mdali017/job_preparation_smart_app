'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { TriangleAlert } from 'lucide-react';
import { MessagePage } from '@/components/layout/MessagePage';
import { Button, buttonClass } from '@/components/ui/formControls';
import { reportError } from '@/lib/reportError';

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  useEffect(() => reportError(error), [error]);

  return (
    <MessagePage
      icon={<TriangleAlert aria-hidden="true" className="h-6 w-6" />}
      title="কিছু একটা সমস্যা হয়েছে"
      action={
        <>
          <Button look="primary" onClick={reset}>
            আবার চেষ্টা করুন
          </Button>
          <Link href="/" className={buttonClass()}>
            হোমে যান
          </Link>
        </>
      }
    >
      আপনার জমা দেওয়া উত্তর ঠিক আছে। বারবার হলে নিচের ‘মতামত দিন’ থেকে জানান।
    </MessagePage>
  );
}
