import { SignedInPage } from '@/features/auth/components/SignedInPage';
import { NewImportForm } from '@/features/imports/components/NewImportForm';

export const dynamic = 'force-dynamic';

export default function NewImportPage() {
  return (
    <SignedInPage
      path="/admin/imports/new"
      back={{ href: '/admin/imports', label: 'সব ইমপোর্ট' }}
      staffOnly
    >
      <NewImportForm />
    </SignedInPage>
  );
}
