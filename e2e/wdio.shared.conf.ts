import fs from 'node:fs';
import type { Options } from '@wdio/types';
import { TEST_IDS } from '../src/constants/testIds';
import { byTestId } from './helpers/selectors';

export const sharedConfig: Partial<Options.Testrunner> = {
  runner: 'local',
  specs: ['./specs/**/*.e2e.ts'],
  exclude: [],
  maxInstances: 1,
  logLevel: 'info',
  bail: 0,
  waitforTimeout: 15000,
  connectionRetryTimeout: 120000,
  connectionRetryCount: 3,
  framework: 'mocha',
  reporters: ['spec'],
  mochaOpts: {
    ui: 'bdd',
    timeout: 180000,
  },
  hostname: '127.0.0.1',
  port: Number(process.env.APPIUM_PORT || 4723),
  path: '/',
  beforeTest: async () => {
    const usernameInput = $(byTestId(TEST_IDS.auth.usernameInput));
    const logoutButton = $(byTestId(TEST_IDS.header.logoutButton));
    await driver.waitUntil(
      async () => {
        if (driver.isAndroid) {
          const startupAllow = $(
            'android=new UiSelector().resourceIdMatches(".*permission_allow_button")'
          );
          if (await startupAllow.isDisplayed().catch(() => false)) {
            await startupAllow.click().catch(() => {});
            await driver.pause(200);
          }
        }
        return (
          (await usernameInput.isDisplayed().catch(() => false)) ||
          (await logoutButton.isDisplayed().catch(() => false))
        );
      },
      { timeout: 20000, interval: 250 }
    );
    if (await logoutButton.isDisplayed().catch(() => false)) {
      await logoutButton.click();
      await usernameInput.waitForDisplayed({ timeout: 10000 });
    }
  },
  afterTest: async (_test, _context, { passed }) => {
    if (!passed) {
      await driver.saveScreenshot('/tmp/wdio-last-failure.png').catch(() => {});
      const source = await driver.getPageSource().catch(() => '');
      if (source) {
        fs.writeFileSync('/tmp/wdio-last-failure.xml', source, 'utf8');
      }
    }
  },
};
