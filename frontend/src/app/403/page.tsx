import Link from 'next/link';
import { ShieldX } from 'lucide-react';
import { MessagePage } from '@/components/layout/MessagePage';
import { buttonClass } from '@/components/ui/formControls';

export default function ForbiddenPage() {
  return (
    <MessagePage
      icon={<ShieldX aria-hidden="true" className="h-6 w-6" />}
      title="প্রবেশাধিকার সংরক্ষিত"
      action={
        <Link href="/dashboard" className={buttonClass('primary')}>
          ড্যাশবোর্ডে ফিরে যান
        </Link>
      }
    >
      দুঃখিত, এই অ্যাডমিন পেজে প্রবেশ করার অনুমতি আপনার অ্যাকাউন্টে নেই।
    </MessagePage>
  );
}
