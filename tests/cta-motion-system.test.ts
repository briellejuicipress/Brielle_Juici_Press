import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

function collectTsxFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      results.push(...collectTsxFiles(full));
    } else if (entry.endsWith('.tsx')) {
      results.push(full);
    }
  }
  return results;
}

test('global CTA motion system defines shared timing tokens, hooks, and GSAP feedback helpers', () => {
  const source = readFileSync(resolve(process.cwd(), 'src/lib/motion/cta.ts'), 'utf8');
  assert.match(source, /export type CtaActionState = 'idle' \| 'loading' \| 'success' \| 'error'/);
  assert.match(source, /export const CTA_TIMING/);
  assert.match(source, /export const CART_ADDED_EVENT = 'bjp:cart-added'/);
  assert.match(source, /export function prefersReducedMotion/);
  assert.match(source, /export function useReducedMotion/);
  assert.match(source, /export function useCtaFeedback/);
  assert.match(source, /export function emitCartAdded/);
  assert.match(source, /export function playCtaConfirmPulse/);
  assert.match(source, /export function playCartBagFeedback/);
  assert.match(source, /clearProps:\s*'transform'/);
});

test('globals.css defines unified CTA primitives, 44px touch rules, state indicators, and reduced-motion override', () => {
  const css = readFileSync(resolve(process.cwd(), 'src/app/globals.css'), 'utf8');
  assert.match(css, /--cta-duration:/);
  assert.match(css, /\.cta-base\s*\{/);
  assert.match(css, /\.cta-touch\s*\{/);
  assert.match(css, /@media \(pointer: coarse\)[\s\S]*min-height:\s*44px/);
  assert.match(css, /\.cta-state\[data-cta-state="loading"\]/);
  assert.match(css, /\.cta-state\[data-cta-state="success"\]/);
  assert.match(css, /\.cta-state\[data-cta-state="error"\]/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*\.shine::after/);
});

test('Button component and CtaButtons support all CTA patterns, 8 states, and accessible attributes', () => {
  const button = readFileSync(resolve(process.cwd(), 'src/components/ui/button.tsx'), 'utf8');
  for (const variant of [
    'default',
    'primary',
    'lime',
    'secondary',
    'outline',
    'destructive',
    'ghost',
    'link',
    'success',
    'nav',
    'cart',
    'checkout',
    'admin',
    'fab',
  ]) {
    assert.match(button, new RegExp(`['"]?${variant}['"]?:`), `Missing Button variant: ${variant}`);
  }
  assert.match(button, /data-cta-state=\{resolvedState\}/);
  assert.match(button, /aria-busy=\{isLoading \|\| undefined\}/);
  assert.match(button, /min-h-\[44px\]/);

  const cta = readFileSync(resolve(process.cwd(), 'src/components/motion/CtaButtons.tsx'), 'utf8');
  assert.match(cta, /export function CtaButton/);
  assert.match(cta, /export function AddToCartButton/);
  assert.match(cta, /export function NavigationCtaLink/);
  assert.match(cta, /export const FloatingActionButton/);
});

test('no TSX file contains malformed Tailwind shadow brackets with spaces inside rgba(255, 255, ...)', () => {
  const files = collectTsxFiles(resolve(process.cwd(), 'src'));
  for (const file of files) {
    const content = readFileSync(file, 'utf8');
    const lines = content.split(/\r?\n/);
    lines.forEach((line, idx) => {
      if (line.includes('shadow-[') && /rgba\(255,\s+255/.test(line)) {
        assert.fail(`Malformed Tailwind shadow rgba spacing in ${file}:${idx + 1}`);
      }
    });
  }
});

test('Navbar and CustomerMobileNav listen to global CART_ADDED_EVENT for coordinated cart feedback', () => {
  const navbar = readFileSync(resolve(process.cwd(), 'src/components/marketing/Navbar.tsx'), 'utf8');
  assert.match(navbar, /CART_ADDED_EVENT/);
  assert.match(navbar, /playCartBagFeedback/);

  const mobileNav = readFileSync(resolve(process.cwd(), 'src/components/customer/CustomerMobileNav.tsx'), 'utf8');
  assert.match(mobileNav, /CART_ADDED_EVENT/);
  assert.match(mobileNav, /playCartBagFeedback/);
});
