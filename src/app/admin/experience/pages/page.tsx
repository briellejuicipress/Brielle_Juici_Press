import { requireAdminRoute } from '@/lib/auth/require-admin-route';
import View from './view';

export default async function PageManagerPage() {
  await requireAdminRoute('/admin/experience/pages');
  return <View />;
}
