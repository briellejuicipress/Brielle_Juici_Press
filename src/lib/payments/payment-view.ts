const STATUS_ALIASES: Readonly<Record<string, string>> = {
  paid: 'successful',
  settled: 'successful',
  success: 'successful',
  canceled: 'cancelled',
  timeout: 'expired',
  timed_out: 'expired',
};

const PAYMENT_LABELS: Readonly<Record<string, string>> = {
  mtn_momo: 'MTN Mobile Money',
  cod: 'Cash on Delivery',
  cash: 'Cash on Delivery',
  telecel_cash: 'Telecel Cash (Legacy)',
  at_money: 'AT Money (Legacy)',
  card: 'Card (Legacy)',
  bank_transfer: 'Bank Transfer',
  legacy: 'Legacy',
};

const LABEL_METHODS: Readonly<Record<string, string>> = {
  'mtn mobile money': 'mtn_momo',
  'mtn momo': 'mtn_momo',
  'cash on delivery': 'cod',
  'telecel cash': 'telecel_cash',
  'telecel cash (legacy)': 'telecel_cash',
  'at money': 'at_money',
  'at money (legacy)': 'at_money',
  card: 'card',
  'card (legacy)': 'card',
  'bank transfer': 'bank_transfer',
  legacy: 'legacy',
};

export function normalizeDisplayPaymentStatus(status: string | null | undefined): string {
  const normalized = String(status ?? '').trim().toLowerCase();
  return STATUS_ALIASES[normalized] ?? normalized;
}

export function isSettledDisplayStatus(status: string | null | undefined): boolean {
  const normalized = normalizeDisplayPaymentStatus(status);
  return normalized === 'successful' || normalized === 'reversed' || normalized === 'refunded';
}

export function isFailedDisplayStatus(status: string | null | undefined): boolean {
  const normalized = normalizeDisplayPaymentStatus(status);
  return (
    normalized === 'failed' ||
    normalized === 'cancelled' ||
    normalized === 'expired' ||
    normalized === 'abandoned'
  );
}

export function isPendingDisplayStatus(status: string | null | undefined): boolean {
  const normalized = normalizeDisplayPaymentStatus(status);
  return (
    normalized === 'created' ||
    normalized === 'initiating' ||
    normalized === 'pending' ||
    normalized === 'processing' ||
    normalized === 'unknown' ||
    normalized === 'requires_reconciliation'
  );
}

export function paymentMethodFromDisplay(value: string | null | undefined): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const lower = raw.toLowerCase();
  if (PAYMENT_LABELS[lower]) return lower;
  return LABEL_METHODS[lower] ?? raw;
}
