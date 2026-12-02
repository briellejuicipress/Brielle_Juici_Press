import { createHmac, timingSafeEqual } from 'node:crypto';

export const PAYSTACK_SIGNATURE_TOLERANCE_SECONDS = 300;
const HEX_SHA512 = /^[0-9a-f]{128}$/;

export interface SignatureSecrets {
  webhookSecrets: readonly string[];
  secretKeys: readonly string[];
}

export type SignatureMode = 'signing-secret' | 'secret-key' | null;

export interface SignatureVerificationResult {
  valid: boolean;
  mode: SignatureMode;
  keyId: string | null;
  reason: 'valid' | 'missing-header' | 'missing-secret' | 'invalid-header' | 'stale-timestamp' | 'invalid-signature';
}

interface ParsedSignatureHeader {
  timestamp: number | null;
  entries: Array<{ keyId: string; hex: string }>;
  malformed: boolean;
}

function constantTimeHexEqual(expected: Buffer, receivedHex: string): boolean {
  if (!HEX_SHA512.test(receivedHex)) return false;
  const received = Buffer.from(receivedHex, 'hex');
  if (received.length !== expected.length) return false;
  return timingSafeEqual(expected, received);
}

function parseSignatureHeader(header: string): ParsedSignatureHeader {
  const result: ParsedSignatureHeader = { timestamp: null, entries: [], malformed: false };

  for (const part of header.split(',')) {
    const separator = part.indexOf('=');
    if (separator === -1) continue;
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();

    if (key === 't') {
      if (result.timestamp !== null || !/^\d+$/.test(value)) {
        result.malformed = true;
        continue;
      }
      result.timestamp = Number(value);
      if (!Number.isSafeInteger(result.timestamp)) result.malformed = true;
    } else if (key === 'v1') {
      const colon = value.indexOf(':');
      if (colon < 1) {
        result.malformed = true;
        continue;
      }
      result.entries.push({ keyId: value.slice(0, colon), hex: value.slice(colon + 1) });
    }
  }

  return result;
}

export function verifyPaystackSignature(
  rawBody: Buffer | string,
  headers: { signing?: string | null; legacy?: string | null },
  secrets: SignatureSecrets,
  nowSeconds: number = Math.floor(Date.now() / 1000)
): SignatureVerificationResult {
  const body = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(rawBody, 'utf8');
  const signingHeader = headers.signing?.trim() ?? '';

  if (signingHeader) {
    if (secrets.webhookSecrets.length === 0) {
      return { valid: false, mode: null, keyId: null, reason: 'missing-secret' };
    }

    const parsed = parseSignatureHeader(signingHeader);
    if (parsed.malformed || parsed.timestamp === null || parsed.entries.length === 0) {
      return { valid: false, mode: null, keyId: null, reason: 'invalid-header' };
    }
    if (Math.abs(nowSeconds - parsed.timestamp) > PAYSTACK_SIGNATURE_TOLERANCE_SECONDS) {
      return { valid: false, mode: null, keyId: null, reason: 'stale-timestamp' };
    }

    const prefix = `${parsed.timestamp}.`;
    for (const secret of secrets.webhookSecrets) {
      const expected = createHmac('sha512', secret).update(prefix).update(body).digest();
      for (const entry of parsed.entries) {
        if (constantTimeHexEqual(expected, entry.hex)) {
          return { valid: true, mode: 'signing-secret', keyId: entry.keyId, reason: 'valid' };
        }
      }
    }

    return { valid: false, mode: null, keyId: null, reason: 'invalid-signature' };
  }

  const legacyHeader = headers.legacy?.trim() ?? '';
  if (!legacyHeader) {
    return { valid: false, mode: null, keyId: null, reason: 'missing-header' };
  }
  if (secrets.secretKeys.length === 0) {
    return { valid: false, mode: null, keyId: null, reason: 'missing-secret' };
  }

  for (const secret of secrets.secretKeys) {
    const expected = createHmac('sha512', secret).update(body).digest();
    if (constantTimeHexEqual(expected, legacyHeader)) {
      return { valid: true, mode: 'secret-key', keyId: null, reason: 'valid' };
    }
  }

  return { valid: false, mode: null, keyId: null, reason: 'invalid-signature' };
}
