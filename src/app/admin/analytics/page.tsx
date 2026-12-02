import { requireAdminRoute } from '@/lib/auth/require-admin-route';
import View from './view';

export default async function AdminAnalyticsPage() {
  await requireAdminRoute('/admin/analytics');
  return <View />;
}
