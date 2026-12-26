// End-to-end tests of the dashboard's dish screens against an in-memory backend. No real account or database is used.
// Not part of `npm test`. Needs Playwright once: npm i --no-save @playwright/test && npx playwright install chromium
// Run: npx playwright test -c tests/e2e --trace off
// On a production build: E2E_BUILD=1 npx playwright test -c tests/e2e --trace off (builds into .next with the mock keys, so build again before a deploy)
// The production build is the real check: the dev server has no prefetching and its first visit of a page can take over 10 seconds.
import { defineConfig } from '@playwright/test';

const PORT = 3210;
const MOCK_PORT = 54999;
const dir = new URL('../..', import.meta.url).pathname;

export default defineConfig({
  testDir: '.',
  outputDir: '../../node_modules/.cache/e2e-results',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: 4,
  reporter: 'list',
  use: { baseURL: `http://localhost:${PORT}`, trace: 'off' },
  projects: [360, 390, 768, 1024, 1440].map((width) => ({
    name: String(width),
    // A plain user agent: PostHog drops events from "HeadlessChrome", and the tests check the (intercepted) events
    use: { userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36', viewport: { width, height: width < 700 ? 800 : 900 }, hasTouch: width < 1024 },
  })),
  webServer: [
    { command: 'node tests/e2e/mock-backend.mjs', cwd: dir, port: MOCK_PORT, reuseExistingServer: true },
    {
      command: process.env.E2E_BUILD ? `npx next build && npx next start -p ${PORT}` : `npx next dev --webpack -p ${PORT}`,
      cwd: dir,
      port: PORT,
      reuseExistingServer: true,
      timeout: 600_000,
      env: {
        NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${MOCK_PORT}`,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: 'mock',
        NEXT_PUBLIC_POSTHOG_KEY: 'phc_mock',
        NEXT_PUBLIC_POSTHOG_HOST: 'http://127.0.0.1:9',
        NEXT_PUBLIC_GOOGLE_AUTH: 'on',
      },
    },
  ],
});
