const STATUS_ALIASES: Readonly<Record<string, string>> = {
  paid: 'successful',
  settled: 'successful',
  success: 'successful',
};

const PAYMENT_LABELS: Readonly<Record<string, string>> = {
  mtn_momo: 'MTN Mobile Money',
  telecel_cash: 'Telecel Cash',
  at_money: 'AT Money',
  card: 'Card',
  cod: 'Cash on Delivery',
  cash: 'Cash on Delivery',
  bank_transfer: 'Bank Transfer',
  legacy: 'Legacy',
};

const LABEL_METHODS: Readonly<Record<string, string>> = {
  'mtn mobile money': 'mtn_momo',
  'telecel cash': 'telecel_cash',
  'at money': 'at_money',
  card: 'card',
  'cash on delivery': 'cod',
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

export function paymentMethodFromDisplay(value: string | null | undefined): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  if (PAYMENT_LABELS[raw.toLowerCase()]) return raw.toLowerCase();
  return LABEL_METHODS[raw.toLowerCase()] ?? raw;
}
