import { requireAdminRoute } from '@/lib/auth/require-admin-route';
import View from './view';

export default async function AdminOrdersPage() {
  await requireAdminRoute('/admin/orders');
  return <View />;
}
