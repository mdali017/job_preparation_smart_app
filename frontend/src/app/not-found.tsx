import Link from 'next/link';
import { SearchX } from 'lucide-react';
import { MessagePage } from '@/components/layout/MessagePage';
import { buttonClass } from '@/components/ui/formControls';

export default function NotFoundPage() {
  return (
    <MessagePage
      icon={<SearchX aria-hidden="true" className="h-6 w-6" />}
      title="পাতাটি পাওয়া যায়নি"
      action={
        <Link href="/" className={buttonClass('primary')}>
          হোমে যান
        </Link>
      }
    >
      ঠিকানাটি ভুল, অথবা পাতাটি সরিয়ে ফেলা হয়েছে।
    </MessagePage>
  );
}
