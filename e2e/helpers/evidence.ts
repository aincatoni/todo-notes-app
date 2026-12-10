import fs from 'node:fs';
import path from 'node:path';

export async function saveEvidenceScreenshot(specName: string): Promise<void> {
  const platform = driver.isAndroid ? 'android' : 'ios';
  const dir = path.resolve(process.cwd(), 'docs', 'evidencias', 'u3', 'fase-6', platform);
  fs.mkdirSync(dir, { recursive: true });
  await driver.saveScreenshot(path.join(dir, `${specName}.png`));
}
