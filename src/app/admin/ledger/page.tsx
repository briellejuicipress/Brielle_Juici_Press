import { requireAdminRoute } from '@/lib/auth/require-admin-route';
import View from './view';

export default async function AdminLedgerPage() {
  await requireAdminRoute('/admin/ledger');
  return <View />;
}
