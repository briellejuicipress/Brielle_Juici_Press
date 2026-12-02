export interface MutationOriginInput {
  origin: string | null | undefined;
  secFetchSite: string | null | undefined;
  expectedOrigin: string;
}

function normalizedOrigin(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value.trim()).origin;
  } catch {
    return null;
  }
}

export function isMutationOriginAllowed(input: MutationOriginInput): boolean {
  const expected = normalizedOrigin(input.expectedOrigin);
  if (!expected) return false;

  const origin = normalizedOrigin(input.origin);
  if (origin) return origin === expected;

  return input.secFetchSite?.trim().toLowerCase() === 'same-origin';
}
