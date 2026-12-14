import { defineConfig } from '@playwright/test'

const isolated = !!process.env.ECLEAN_QA_DIR
const port = isolated ? 4174 : 4173
const baseURL = 'http://127.0.0.1:' + port
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH

export default defineConfig({
  testDir: '.',
  testMatch: isolated ? 'isolated.spec.mjs' : 'public.spec.mjs',
  timeout: isolated ? 90000 : 30000,
  // Keep automatic diagnostic snapshots inside the disposable test cluster.
  // Only the explicit fictional-fixture screenshots belong in CI artifacts.
  outputDir: isolated ? process.env.ECLEAN_QA_DIR + '/test-results' : '../test-results/public',
  retries: 0,
  workers: 1,
  reporter: isolated ? [['list']] : [['list'], ['html', {open: 'never', outputFolder: '../playwright-report'}]],
  use: {
    baseURL,
    headless: true,
    launchOptions: {executablePath},
    // Auth requests carry credentials and tokens. Never trace or record them.
    trace: isolated ? 'off' : 'retain-on-failure',
    screenshot: isolated ? 'off' : 'only-on-failure',
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port ' + port + ' --strictPort'
      + (isolated ? ' --outDir "$ECLEAN_QA_DIR/dist" --bypass-lock' : ''),
    url: baseURL,
    timeout: 30000,
    reuseExistingServer: false,
  },
})
