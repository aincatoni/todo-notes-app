import type { Options } from '@wdio/types';
import { sharedConfig } from './wdio.shared.conf';

export const config = {
  ...sharedConfig,
  capabilities: [
    {
      platformName: 'iOS',
      'appium:automationName': 'XCUITest',
      'appium:deviceName': process.env.IOS_DEVICE_NAME || 'iPhone 18 Pro',
      'appium:platformVersion': process.env.IOS_PLATFORM_VERSION || '27.2',
      'appium:bundleId': 'com.ipss.todonotesapp',
      'appium:noReset': false,
      'appium:newCommandTimeout': 120,
    },
  ],
};
