import { requireAdminRoute } from '@/lib/auth/require-admin-route';
import View from './view';

export default async function AdminDashboardPage() {
  await requireAdminRoute('/admin/dashboard');
  return <View />;
}
