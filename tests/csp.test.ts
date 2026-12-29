import assert from 'node:assert/strict';
import test from 'node:test';
import { buildContentSecurityPolicy } from '../src/lib/security/csp.ts';

function directive(csp: string, name: string): string {
  const match = csp.split('; ').find((entry) => entry.startsWith(`${name} `));
  assert.ok(match, `missing ${name} directive`);
  return match;
}

test('production CSP uses a nonce and omits unsafe-inline for scripts and styles', () => {
  const csp = buildContentSecurityPolicy({ nonce: 'abc123' });

  assert.equal(
    directive(csp, 'script-src'),
    "script-src 'self' 'nonce-abc123' 'strict-dynamic'"
  );
  assert.equal(directive(csp, 'style-src'), "style-src 'self' 'nonce-abc123'");
  assert.equal(directive(csp, 'script-src').includes("'unsafe-inline'"), false);
  assert.equal(directive(csp, 'style-src').includes("'unsafe-inline'"), false);
  assert.equal(directive(csp, 'script-src').includes("'unsafe-eval'"), false);
});

test('CSP retains narrow style attribute allowance and configured origins', () => {
  const csp = buildContentSecurityPolicy({
    nonce: 'xyz789',
    sentryOrigin: 'https://sentry.example',
  });

  assert.equal(directive(csp, 'style-src-attr'), "style-src-attr 'unsafe-inline'");
  assert.match(directive(csp, 'media-src'), /https:\/\/\*\.supabase\.co/);
  assert.match(directive(csp, 'connect-src'), /https:\/\/sentry\.example$/);
  assert.equal(directive(csp, 'frame-src'), "frame-src 'none'");
});

test('development CSP adds unsafe-eval only', () => {
  const csp = buildContentSecurityPolicy({ nonce: 'dev', isDev: true });

  assert.match(directive(csp, 'script-src'), /'unsafe-eval'$/);
  assert.equal(directive(csp, 'style-src').includes("'unsafe-inline'"), false);
});
