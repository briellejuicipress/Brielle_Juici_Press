import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3100';
const parsedBaseURL = new URL(baseURL);
const serverHost = parsedBaseURL.hostname || '127.0.0.1';
const serverPort = parsedBaseURL.port || '3100';
const localChromiumExecutable =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ??
  [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ].find((candidate) => existsSync(candidate));

if (!process.env.PLAYWRIGHT_SUPABASE_STUB_URL) {
  const stub = createServer((request, response) => {
    response.setHeader('Access-Control-Allow-Origin', '*');
    response.setHeader('Access-Control-Allow-Headers', '*');
    response.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
    response.setHeader('Content-Type', 'application/json');

    if (request.method === 'OPTIONS') {
      response.statusCode = 204;
      response.end();
      return;
    }

    const url = new URL(request.url ?? '/', 'http://127.0.0.1');

    if (url.pathname === '/rest/v1/rpc/consume_rate_limit') {
      response.end(
        JSON.stringify({
          allowed: true,
          limit: 120,
          remaining: 119,
          retryAfter: 0,
          resetAt: Date.now() + 60_000,
        })
      );
      return;
    }

    if (url.pathname === '/rest/v1/store_settings') {
      response.end(
        JSON.stringify({
          id: true,
          business_name: 'BRIELLE JUICI PRESS',
          currency: 'GHS',
          whatsapp_number: '233593953835',
          delivery_fee: 10,
          free_delivery_threshold: 150,
          order_form_pricing: {},
        })
      );
      return;
    }

    if (url.pathname.startsWith('/auth/v1/')) {
      response.statusCode = 401;
      response.end(JSON.stringify({ message: 'Not authenticated' }));
      return;
    }

    response.end('[]');
  });

  await new Promise<void>((resolve, reject) => {
    stub.once('error', reject);
    stub.listen(0, '127.0.0.1', resolve);
  });

  const address = stub.address() as AddressInfo;
  process.env.PLAYWRIGHT_SUPABASE_STUB_URL = `http://127.0.0.1:${address.port}`;
  process.on('exit', () => stub.close());
}

const supabaseStubURL = process.env.PLAYWRIGHT_SUPABASE_STUB_URL!;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  workers: 2,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: [['list']],
  timeout: 90_000,
  expect: {
    timeout: 20_000,
  },
  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(localChromiumExecutable
          ? { launchOptions: { executablePath: localChromiumExecutable } }
          : {}),
      },
    },
  ],
  webServer: {
    command: `npm run dev -- --hostname ${serverHost} --port ${serverPort}`,
    url: baseURL,
    reuseExistingServer: Boolean(process.env.PLAYWRIGHT_REUSE_SERVER),
    timeout: 120_000,
    stdout: 'pipe',
    stderr: 'pipe',
    env: {
      ...process.env,
      NEXT_DIST_DIR: '.next-e2e',
      NEXT_PUBLIC_SUPABASE_URL: supabaseStubURL,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'e2e-local-supabase-anon-key-000000',
      SUPABASE_SERVICE_ROLE_KEY: 'e2e-local-supabase-service-role-key-000000',
      APP_OWNER_USER_ID: '',
      MTN_MOMO_ENVIRONMENT: 'sandbox',
      MTN_MOMO_ALLOW_PRODUCTION: 'false',
    } as Record<string, string>,
  },
});
