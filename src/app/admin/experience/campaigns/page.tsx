import { requireAdminRoute } from '@/lib/auth/require-admin-route';
import View from './view';

export default async function VisualCampaignsPage() {
  await requireAdminRoute('/admin/experience/campaigns');
  return <View />;
}
