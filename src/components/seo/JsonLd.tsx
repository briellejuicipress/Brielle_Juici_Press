import { headers } from 'next/headers';
import type { JsonLdGraph, JsonLdNode } from '@/lib/seo/json-ld';

export async function JsonLd({ data }: { data: JsonLdGraph | JsonLdNode | null }) {
  if (!data) return null;

  let nonce: string | undefined;
  try {
    const requestHeaders = await headers();
    nonce = requestHeaders.get('x-nonce')?.trim() || undefined;
  } catch {
    nonce = undefined;
  }

  const safeJson = JSON.stringify(data).replace(/</g, '\\u003c');

  return (
    <script
      type="application/ld+json"
      nonce={nonce}
      dangerouslySetInnerHTML={{ __html: safeJson }}
    />
  );
}
