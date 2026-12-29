import { requireAdminRoute } from '@/lib/auth/require-admin-route';
import View from './view';

export default async function LandingPageStudioPage() {
  await requireAdminRoute('/admin/experience/landing');
  return <View />;
}
