import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sharedConfig } from './wdio.shared.conf';

const APP_ID = 'com.ipss.todonotesapp';
const sdkRoot =
  process.env.ANDROID_HOME ||
  process.env.ANDROID_SDK_ROOT ||
  path.join(os.homedir(), 'Library', 'Android', 'sdk');
const adbBin = path.join(sdkRoot, 'platform-tools', 'adb');
const emulatorBin = path.join(sdkRoot, 'emulator', 'emulator');

function hasConnectedDevice(): boolean {
  try {
    const output = execFileSync(adbBin, ['devices'], { encoding: 'utf8' });
    return output
      .split(/\r?\n/)
      .slice(1)
      .some((line) => /\tdevice$/.test(line.trim()));
  } catch {
    return false;
  }
}

function listAvailableAvds(): string[] {
  try {
    const output = execFileSync(emulatorBin, ['-list-avds'], { encoding: 'utf8' });
    return output
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const config = {
  ...sharedConfig,
  capabilities: [
    {
      platformName: 'Android',
      'appium:automationName': 'UiAutomator2',
      'appium:deviceName': process.env.ANDROID_DEVICE_NAME || 'Medium_Phone_API_37.0',
      'appium:appPackage': APP_ID,
      'appium:appActivity': '.MainActivity',
      'appium:noReset': false,
      'appium:autoGrantPermissions': false,
      'appium:disableWindowAnimation': true,
      'appium:newCommandTimeout': 120,
    },
  ],
  onPrepare: async () => {
    if (!hasConnectedDevice()) {
      const avds = listAvailableAvds();
      const requested = process.env.ANDROID_DEVICE_NAME || 'Medium_Phone_API_37.0';
      const targetAvd = avds.includes(requested) ? requested : avds[0];
      if (!targetAvd) {
        throw new Error(
          `No hay emulador Android conectado y no se encontraron AVDs en ${emulatorBin}`
        );
      }

      spawn(emulatorBin, ['-avd', targetAvd], {
        detached: true,
        stdio: 'ignore',
      }).unref();

      execFileSync(adbBin, ['wait-for-device'], { timeout: 120000 });

      const deadline = Date.now() + 120000;
      let booted = false;
      while (Date.now() < deadline) {
        try {
          const prop = execFileSync(adbBin, ['shell', 'getprop', 'sys.boot_completed'], {
            encoding: 'utf8',
          }).trim();
          if (prop === '1') {
            booted = true;
            break;
          }
        } catch {
          // Esperar mientras arranca el sistema Android
        }
        await sleep(2000);
      }
      if (!booted) {
        throw new Error(`El emulador Android (${targetAvd}) no completó el arranque en 120s`);
      }
      await sleep(2000);
    }

    try {
      execFileSync(adbBin, ['reverse', 'tcp:8081', 'tcp:8081'], { stdio: 'ignore' });
    } catch {
      // Continuar si reverse falla transitoriamente
    }

    let appInstalled = false;
    try {
      const pmOutput = execFileSync(adbBin, ['shell', 'pm', 'path', APP_ID], {
        encoding: 'utf8',
      });
      appInstalled = pmOutput.includes('package:');
    } catch {
      appInstalled = false;
    }

    if (!appInstalled) {
      const apkPath = path.resolve(
        process.cwd(),
        'android/app/build/outputs/apk/debug/app-debug.apk'
      );
      if (fs.existsSync(apkPath)) {
        execFileSync(adbBin, ['install', '-r', apkPath], { stdio: 'inherit' });
      }
    }
  },
  before: async () => {
    try {
      execFileSync(adbBin, ['reverse', 'tcp:8081', 'tcp:8081'], { stdio: 'ignore' });
    } catch {
      // Ignorar si no hay dispositivo listo
    }
    // Asegura ubicación del emulador activa con GPS para que expo-location reciba fixes
    for (const args of [
      ['shell', 'cmd', 'location', 'set-location-enabled', 'true'],
      ['shell', 'settings', 'put', 'secure', 'location_mode', '3'],
      ['emu', 'geo', 'fix', '-70.6693', '-33.4489', '520'],
    ]) {
      try {
        execFileSync(adbBin, args, { stdio: 'ignore', timeout: 10000 });
      } catch {
        // Comando opcional según versión de Android
      }
    }
    await driver.updateSettings({ waitForIdleTimeout: 100 }).catch(() => {});
  },
};
