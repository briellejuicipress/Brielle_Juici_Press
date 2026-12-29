import { requireAdminRoute } from '@/lib/auth/require-admin-route';
import View from './view';

export default async function TemplateLibraryPage() {
  await requireAdminRoute('/admin/experience/templates');
  return <View />;
}
