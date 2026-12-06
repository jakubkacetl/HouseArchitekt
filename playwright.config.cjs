const { defineConfig, devices } = require('@playwright/test');
module.exports = defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [['list'], ['html', {open:'never'}], ['junit', {outputFile:'test-results/junit.xml'}]],
  use: {baseURL:'http://127.0.0.1:8000', viewport:{width:1440,height:1000}, trace:'retain-on-failure', screenshot:'only-on-failure', video:'retain-on-failure'},
  projects: [
    {name:'chromium', use:{...devices['Desktop Chrome'], viewport:{width:1440,height:1000}}},
    {name:'firefox', use:{...devices['Desktop Firefox'], viewport:{width:1440,height:1000}}},
    {name:'webkit', use:{...devices['Desktop Safari'], viewport:{width:1440,height:1000}}}
  ],
  webServer: {command:'python3 -m http.server 8000 --bind 127.0.0.1 --directory dist', url:'http://127.0.0.1:8000', reuseExistingServer:!process.env.CI, timeout:30000}
});
