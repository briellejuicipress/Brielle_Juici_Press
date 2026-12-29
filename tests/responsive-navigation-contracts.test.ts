import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = process.cwd();

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(root, relPath), 'utf8');
}

test('layout configures Next.js viewport-fit cover and device width scaling', () => {
  const layout = readSrc('src/app/layout.tsx');
  assert.match(layout, /export const viewport:\s*Viewport/);
  assert.ok(layout.includes('device-width'));
  assert.ok(layout.includes('cover'));
  assert.ok(layout.includes('min-h-dvh'));
});

test('globals.css prevents iOS coarse-pointer input zoom and protects reduced motion and tour popovers', () => {
  const css = readSrc('src/app/globals.css');
  assert.ok(css.includes('@media (hover: none) and (pointer: coarse)'));
  assert.ok(css.includes('font-size: max(16px, 1em)'));
  assert.ok(css.includes('.cta-touch-square'));
  assert.ok(css.includes('min(330px, calc(100vw - 1.5rem))'));
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'));
});

test('SmoothScroll protects native scroll containers, scroll restoration, and anchor navigation', () => {
  const smooth = readSrc('src/components/motion/SmoothScroll.tsx');
  assert.ok(smooth.includes('hasNestedScrollContainer'));
  assert.ok(smooth.includes("window.history.scrollRestoration = 'auto'"));
  assert.ok(smooth.includes('data-scroll-locked'));
  assert.ok(smooth.includes('a[href^="#"]'));
});

test('CustomerMobileNav exposes Home, Shop, Orders, Account destinations with safe-area padding', () => {
  const mobileNav = readSrc('src/components/customer/CustomerMobileNav.tsx');
  assert.ok(mobileNav.includes('aria-label="Customer mobile navigation"'));
  assert.ok(mobileNav.includes("href: '/'"));
  assert.ok(mobileNav.includes("label: 'Home'"));
  assert.ok(mobileNav.includes("href: '/menu'"));
  assert.ok(mobileNav.includes("label: 'Shop'"));
  assert.ok(mobileNav.includes("href: '/orders'"));
  assert.ok(mobileNav.includes("label: 'Orders'"));
  assert.ok(mobileNav.includes("href: '/account'"));
  assert.ok(mobileNav.includes("label: 'Account'"));
  assert.ok(mobileNav.includes('env(safe-area-inset-bottom)'));
  assert.ok(mobileNav.includes('md:hidden'));
});

test('BrielleAssistantLauncher clears mobile bottom nav and CartSheet keeps CTA inside dvh bounds', () => {
  const launcher = readSrc('src/components/support/BrielleAssistantLauncher.tsx');
  assert.ok(launcher.includes('env(safe-area-inset-bottom)'));
  const cart = readSrc('src/components/customer/CartSheet.tsx');
  assert.ok(cart.includes('h-dvh max-h-dvh'));
  assert.ok(cart.includes('min-h-0 flex-1'));
  assert.ok(cart.includes('overflow-y-auto'));
});

test('AdminPageShell and AdminSidebar preserve single-screen dvh shell, drawer, and collapsible groups', () => {
  const shell = readSrc('src/components/layout/AdminPageShell.tsx');
  assert.ok(shell.includes('h-dvh'));
  assert.ok(shell.includes('overflow-hidden'));
  assert.ok(shell.includes('lg:hidden'));
  assert.ok(shell.includes('bjp:admin:sidebar-collapsed'));

  const sidebar = readSrc('src/components/layout/AdminSidebar.tsx');
  assert.ok(sidebar.includes('Experience Management'));
  assert.ok(sidebar.includes('Brand Management'));
  assert.ok(sidebar.includes('Business Operations'));
  assert.ok(sidebar.includes('/admin/experience/assets'));
  assert.ok(sidebar.includes('--bjp-brand-primary'));
  assert.ok(sidebar.includes('aria-expanded='));

  const globals = readSrc('src/app/globals.css');
  assert.ok(globals.includes('--bjp-brand-primary'));
});

test('admin products shares full editor parity and admin fulfil uses horizontally scrollable pricing table', () => {
  const productsView = readSrc('src/app/admin/products/view.tsx');
  assert.ok(productsView.includes('renderEditorTabs()'));
  assert.ok(productsView.includes('renderEditorForm()'));
  assert.ok(productsView.includes('overflow-x-auto'));

  const fulfilView = readSrc('src/app/admin/fulfil/view.tsx');
  assert.ok(fulfilView.includes('overflow-x-auto'));
  assert.ok(fulfilView.includes('sm:col-span-2'));
  assert.ok(!fulfilView.includes('className="col-span-2"'));
});
