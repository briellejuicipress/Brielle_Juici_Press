import { requireAdminRoute } from '@/lib/auth/require-admin-route';
import View from './view';

export default async function AdminMarketingPage() {
  await requireAdminRoute('/admin/marketing');
  return <View />;
}
