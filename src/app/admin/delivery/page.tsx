import { requireAdminRoute } from '@/lib/auth/require-admin-route';
import View from './view';

export default async function AdminDeliveryPage() {
  await requireAdminRoute('/admin/delivery');
  return <View />;
}
