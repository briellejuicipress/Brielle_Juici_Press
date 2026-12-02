import { requireAdminRoute } from '@/lib/auth/require-admin-route';
import View from './view';

export default async function AdminCustomersPage() {
  await requireAdminRoute('/admin/customers');
  return <View />;
}
