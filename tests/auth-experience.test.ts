import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import {
  DEFAULT_UNCONFIGURED_AUTH_STATUS,
  OAUTH_PROVIDERS,
  mapAuthErrorParam,
  parseSupabaseAuthSettings,
  resolveOAuthCallbackErrorKey,
  resolveTrustedRequestOrigin,
  safeCustomerRedirectPath,
} from '../src/lib/auth/oauth-providers.ts';

function readWorkspace(relPath: string): string {
  return readFileSync(resolve(process.cwd(), relPath), 'utf8');
}

test('parseSupabaseAuthSettings accurately reflects live external provider flags and passwordless gating', () => {
  assert.deepEqual(parseSupabaseAuthSettings(null), DEFAULT_UNCONFIGURED_AUTH_STATUS);

  const disabledSocial = parseSupabaseAuthSettings({
    external: { google: false, apple: false, facebook: false, email: true },
    disable_signup: false,
    mailer_autoconfirm: false,
  });

  assert.equal(disabledSocial.configured, true);
  assert.deepEqual(disabledSocial.providers, {
    google: false,
    apple: false,
    facebook: false,
    email: true,
  });
  assert.equal(disabledSocial.emailSignupEnabled, true);
  assert.equal(disabledSocial.emailConfirmationRequired, true);
  assert.equal(disabledSocial.passwordlessEnabled, false);

  const enabledGoogleAndPasswordless = parseSupabaseAuthSettings(
    {
      external: { google: true, apple: false, facebook: true, email: true },
      disable_signup: false,
      mailer_autoconfirm: true,
    },
    { passwordlessDeliberatelyEnabled: true }
  );

  assert.deepEqual(enabledGoogleAndPasswordless.providers, {
    google: true,
    apple: false,
    facebook: true,
    email: true,
  });
  assert.equal(enabledGoogleAndPasswordless.emailConfirmationRequired, false);
  assert.equal(enabledGoogleAndPasswordless.passwordlessEnabled, true);
});

test('OAuth callback error mapping and trusted origin resolution fail safe', () => {
  assert.equal(
    resolveOAuthCallbackErrorKey({ error: 'access_denied', errorDescription: 'User denied access' }),
    'oauth_cancelled'
  );
  assert.equal(
    resolveOAuthCallbackErrorKey({ errorCode: 'identity_already_exists' }),
    'identity_already_linked'
  );
  assert.equal(
    resolveOAuthCallbackErrorKey({ error: 'Unsupported provider: provider is not enabled' }),
    'provider_not_configured'
  );
  assert.equal(
    resolveOAuthCallbackErrorKey({ errorCode: 'manual_linking_disabled' }),
    'manual_linking_disabled'
  );
  assert.equal(
    resolveOAuthCallbackErrorKey({ errorCode: 'email_exists' }),
    'account_exists_link_required'
  );
  assert.equal(
    resolveOAuthCallbackErrorKey({ errorCode: 'flow_state_expired' }),
    'oauth_state_expired'
  );

  assert.match(mapAuthErrorParam('oauth_cancelled') ?? '', /cancelled/i);
  assert.match(mapAuthErrorParam('provider_not_configured') ?? '', /Continue with Email/i);
  assert.match(mapAuthErrorParam('account_exists_link_required') ?? '', /already exists/i);
  assert.match(mapAuthErrorParam('oauth_state_expired') ?? '', /session expired/i);
  assert.equal(mapAuthErrorParam('unknown_code'), null);

  assert.equal(safeCustomerRedirectPath('/menu'), '/menu');
  assert.equal(safeCustomerRedirectPath('/checkout?step=2'), '/checkout?step=2');
  assert.equal(safeCustomerRedirectPath('/admin/dashboard'), '/account');
  assert.equal(safeCustomerRedirectPath('/api/admin/users'), '/account');
  assert.equal(safeCustomerRedirectPath('/auth/callback'), '/account');
  assert.equal(safeCustomerRedirectPath('//evil.example'), '/account');

  assert.equal(
    resolveTrustedRequestOrigin('http://localhost:3000/auth/callback', {
      get: (name) =>
        name === 'x-forwarded-host'
          ? 'briellejuicipress.com'
          : name === 'x-forwarded-proto'
            ? 'https'
            : null,
    }),
    'https://briellejuicipress.com'
  );

  assert.equal(
    resolveTrustedRequestOrigin('http://localhost:3000/auth/callback', {
      get: (name) => (name === 'x-forwarded-host' ? 'evil.com@localhost:3000' : null),
    }),
    'http://localhost:3000'
  );
});

test('storefront removes landing hero and customer sign-in while archiving the reusable template', () => {
  const homeView = readWorkspace('src/app/view.tsx');
  assert.match(homeView, /s\.sectionType !== 'hero'/);
  assert.doesNotMatch(homeView, /SocialAuthButtons/);
  assert.doesNotMatch(homeView, /EmailAuthDialog/);
  assert.doesNotMatch(homeView, /<CustomerAuthForm/);
  assert.match(homeView, /\/privacy-policy/);
  assert.match(homeView, /\/terms-of-service/);

  const loginPage = readWorkspace('src/app/login/page.tsx');
  assert.match(loginPage, /redirect\('\/menu'\)/);
  assert.doesNotMatch(loginPage, /SocialAuthButtons/);
  assert.doesNotMatch(loginPage, /CustomerAuthForm/);

  assert.equal(existsSync(resolve(process.cwd(), 'templates/landing-page-template/LandingPageHeroTemplate.tsx')), true);
  assert.equal(existsSync(resolve(process.cwd(), 'templates/landing-page-template/CustomerLoginTemplate.tsx')), true);

  assert.deepEqual(
    OAUTH_PROVIDERS.map((p) => p.id),
    ['google', 'apple', 'facebook']
  );
});

test('Privacy Policy and Terms of Service routes exist with honest owner review disclosures', () => {
  for (const legalFile of [
    'src/app/privacy-policy/page.tsx',
    'src/app/terms-of-service/page.tsx',
  ]) {
    assert.equal(existsSync(resolve(process.cwd(), legalFile)), true, `Missing ${legalFile}`);
    const content = readWorkspace(legalFile);
    assert.match(content, /buildPageMetadata/);
    assert.match(content, /Owner Review Required/);
    assert.doesNotMatch(content, /SOC 2|ISO 27001|HIPAA|PCI-DSS certified/i);
  }
});

test('auth callback and logout endpoints preserve admin isolation and clear sessions safely', () => {
  const callbackSrc = readWorkspace('src/app/auth/callback/route.ts');
  assert.match(callbackSrc, /safeCustomerRedirectPath/);
  assert.match(callbackSrc, /targetUrl\.origin !== origin/);
  assert.match(callbackSrc, /account_status !== 'active'/);
  assert.match(callbackSrc, /role: 'customer'/);
  assert.doesNotMatch(callbackSrc, /super_admin|createAdminSession/);

  assert.equal(existsSync(resolve(process.cwd(), 'src/app/api/auth/logout/route.ts')), true);
  const logoutSrc = readWorkspace('src/app/api/auth/logout/route.ts');
  assert.match(logoutSrc, /clearAdminSessionCookie/);
  assert.match(logoutSrc, /signOut/);
});

test('no OAuth client secrets are exposed in client source files', () => {
  for (const relPath of [
    'src/lib/auth/oauth-providers.ts',
    'src/lib/auth/auth-context.tsx',
    'src/components/auth/SocialAuthButtons.tsx',
    'src/components/auth/EmailAuthDialog.tsx',
    'src/components/auth/CustomerAuthForm.tsx',
    'src/app/view.tsx',
    'src/app/login/page.tsx',
  ]) {
    const src = readWorkspace(relPath);
    assert.doesNotMatch(src, /GOOGLE_CLIENT_SECRET|APPLE_CLIENT_SECRET|FACEBOOK_APP_SECRET|SERVICE_ROLE/i);
  }
});
