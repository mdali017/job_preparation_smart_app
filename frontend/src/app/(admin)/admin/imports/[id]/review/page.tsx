import { SignedInPage } from '@/features/auth/components/SignedInPage';
import { ImportReviewView } from '@/features/imports/components/ImportReviewView';

export const dynamic = 'force-dynamic';

export default async function ImportReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <SignedInPage
      path={`/admin/imports/${id}/review`}
      back={{ href: '/admin/imports', label: 'সব ইমপোর্ট' }}
      staffOnly
    >
      <ImportReviewView importId={id} />
    </SignedInPage>
  );
}
