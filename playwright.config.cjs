const {defineConfig, devices} = require('@playwright/test')

const liveUrl = process.env.PLAYWRIGHT_BASE_URL
const reportSuffix = liveUrl ? '-live' : ''
const localUrl = 'http://127.0.0.1:8417'

module.exports = defineConfig({
  testDir: './tests',
  forbidOnly: true,
  outputDir: 'test-results' + reportSuffix,
  reporter: [
    ['list'],
    ['html', {open: 'never', outputFolder: 'playwright-report' + reportSuffix}],
  ],
  use: {
    baseURL: liveUrl || localUrl,
    reducedMotion: 'no-preference',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {name: 'desktop-chrome', use: {...devices['Desktop Chrome']}},
    {name: 'desktop-firefox', use: {...devices['Desktop Firefox']}},
    {name: 'desktop-webkit', use: {...devices['Desktop Safari']}},
    {name: 'mobile-android', use: {...devices['Pixel 7']}},
    {name: 'mobile-iphone', use: {...devices['iPhone 13']}},
  ],
  webServer: liveUrl ? undefined : {
    command: 'python3 -m http.server 8417 --bind 127.0.0.1',
    url: localUrl,
  },
})
