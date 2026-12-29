import { requireAdminRoute } from '@/lib/auth/require-admin-route';
import View from './view';

export default async function ThemeManagerPage() {
  await requireAdminRoute('/admin/experience/themes');
  return <View />;
}
