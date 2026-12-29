import { requireAdminRoute } from '@/lib/auth/require-admin-route';
import { BrandStudioWorkspace } from '@/components/admin/experience/BrandStudioWorkspace';

export default async function BrandAssetLibraryPage() {
  await requireAdminRoute('/admin/experience/assets');
  return <BrandStudioWorkspace initialTab="assets" />;
}
