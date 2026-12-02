import { requireAdminRoute } from '@/lib/auth/require-admin-route';
import View from './view';

export default async function AdminSettingsPage() {
  await requireAdminRoute('/admin/settings');
  return <View />;
}
