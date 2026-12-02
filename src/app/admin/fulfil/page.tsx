import { requireAdminRoute } from '@/lib/auth/require-admin-route';
import View from './view';

export default async function AdminFulfilPage() {
  await requireAdminRoute('/admin/fulfil');
  return <View />;
}
