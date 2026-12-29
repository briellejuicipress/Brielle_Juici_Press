import { requireAdminRoute } from '@/lib/auth/require-admin-route';
import View from './view';

export default async function PublishingCalendarPage() {
  await requireAdminRoute('/admin/experience/calendar');
  return <View />;
}
