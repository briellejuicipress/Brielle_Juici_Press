import { requireAdminRoute } from '@/lib/auth/require-admin-route';
import View from './view';

export default async function BrandStudioPage() {
  await requireAdminRoute('/admin/experience/brand');
  return <View />;
}
