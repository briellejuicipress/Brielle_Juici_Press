import { requireAdminRoute } from '@/lib/auth/require-admin-route';
import View from './view';

export default async function HomepageStudioPage() {
  await requireAdminRoute('/admin/experience/homepage');
  return <View />;
}
