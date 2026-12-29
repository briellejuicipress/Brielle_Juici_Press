import { requireAdminRoute } from '@/lib/auth/require-admin-route';
import View from './view';

export default async function SocialMediaManagerPage() {
  await requireAdminRoute('/admin/experience/social');
  return <View />;
}
