import assert from 'node:assert/strict';
import test from 'node:test';
import { isMutationOriginAllowed } from '../src/lib/security/origin.ts';

const expectedOrigin = 'https://briellejuicipress.com';

test('mutation origin accepts same-origin requests', () => {
  assert.equal(
    isMutationOriginAllowed({ origin: expectedOrigin, secFetchSite: 'same-origin', expectedOrigin }),
    true
  );
  assert.equal(
    isMutationOriginAllowed({ origin: null, secFetchSite: 'same-origin', expectedOrigin }),
    true
  );
});

test('mutation origin rejects cross-origin and missing signals', () => {
  assert.equal(
    isMutationOriginAllowed({ origin: 'https://evil.example', secFetchSite: 'cross-site', expectedOrigin }),
    false
  );
  assert.equal(
    isMutationOriginAllowed({ origin: 'null', secFetchSite: null, expectedOrigin }),
    false
  );
  assert.equal(
    isMutationOriginAllowed({ origin: null, secFetchSite: 'same-site', expectedOrigin }),
    false
  );
});
