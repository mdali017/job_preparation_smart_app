import { SignedInPage } from '@/features/auth/components/SignedInPage';
import { FeedbackView } from '@/features/feedback/components/FeedbackView';

export const dynamic = 'force-dynamic';

export default function AdminFeedbackPage() {
  return (
    <SignedInPage path="/admin/feedback" back={{ href: '/admin', label: 'অ্যাডমিন হোম' }} staffOnly>
      <FeedbackView />
    </SignedInPage>
  );
}
