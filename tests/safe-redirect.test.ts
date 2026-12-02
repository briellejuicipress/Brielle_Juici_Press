import assert from 'node:assert/strict';
import test from 'node:test';
import { safeRedirectPath } from '../src/lib/auth/safe-redirect.ts';

test('safeRedirectPath accepts normal internal paths', () => {
  assert.equal(safeRedirectPath('/orders'), '/orders');
  assert.equal(safeRedirectPath('/orders?status=delivered&page=2'), '/orders?status=delivered&page=2');
  assert.equal(safeRedirectPath('/admin/orders/123'), '/admin/orders/123');
});

test('safeRedirectPath rejects external and encoded redirects', () => {
  for (const value of [
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    '/orders//evil',
    '/orders/../admin',
    '/orders?next=%2f%2fevil.example',
    '/orders?next=%5c',
    '/orders\nSet-Cookie:x=1',
    'x',
  ]) {
    assert.equal(safeRedirectPath(value), '/account');
  }
});
