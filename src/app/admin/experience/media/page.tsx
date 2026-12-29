import { requireAdminRoute } from '@/lib/auth/require-admin-route';
import View from './view';

export default async function MotionMediaLibraryPage() {
  await requireAdminRoute('/admin/experience/media');
  return <View />;
}
