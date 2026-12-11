import { describe, expect, test } from 'bun:test';
import fs from 'node:fs';
import path from 'node:path';
import { TEST_IDS } from '../constants/testIds';

function collectTestIds(obj: Record<string, unknown>, prefix = ''): { path: string; value: unknown }[] {
  const entries: { path: string; value: unknown }[] = [];
  for (const [key, val] of Object.entries(obj)) {
    const currentPath = prefix ? `${prefix}.${key}` : key;
    if (val !== null && typeof val === 'object' && !Array.isArray(val)) {
      entries.push(...collectTestIds(val as Record<string, unknown>, currentPath));
    } else {
      entries.push({ path: currentPath, value: val });
    }
  }
  return entries;
}

describe('TEST_IDS (Fase 5 — Selectores deterministas E2E)', () => {
  test('todos los identificadores son strings no vacíos y siguen convención consistente', () => {
    const entries = collectTestIds(TEST_IDS);
    expect(entries.length).toBeGreaterThan(0);

    const convention = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;
    for (const { value } of entries) {
      expect(typeof value).toBe('string');
      const str = value as string;
      expect(str.trim().length).toBeGreaterThan(0);
      expect(convention.test(str)).toBe(true);
    }
  });

  test('no existen identificadores duplicados en TEST_IDS', () => {
    const entries = collectTestIds(TEST_IDS);
    const seen = new Map<string, string>();
    const duplicates: string[] = [];

    for (const { path: idPath, value } of entries) {
      const str = value as string;
      if (seen.has(str)) {
        duplicates.push(`${str} (${seen.get(str)} y ${idPath})`);
      } else {
        seen.set(str, idPath);
      }
    }

    expect(duplicates).toEqual([]);
  });

  test('todos los selectores críticos de E2E están cableados en los componentes JSX', () => {
    const rootDir = path.resolve(import.meta.dir, '..', '..');
    const componentsDir = path.join(rootDir, 'src', 'components');
    const sourceFiles = [
      path.join(rootDir, 'App.tsx'),
      path.join(rootDir, 'src', 'screens', 'LoginScreen.tsx'),
      ...fs
        .readdirSync(componentsDir)
        .filter((file) => file.endsWith('.tsx'))
        .map((file) => path.join(componentsDir, file)),
    ];

    const combinedSource = sourceFiles
      .map((filePath) => fs.readFileSync(filePath, 'utf8'))
      .join('\n');

    const requiredSelectors = [
      'TEST_IDS.app.loadingContainer',
      'TEST_IDS.app.mainContainer',
      'TEST_IDS.app.fabAddTask',
      'TEST_IDS.auth.screen',
      'TEST_IDS.auth.modeLoginTab',
      'TEST_IDS.auth.modeRegisterTab',
      'TEST_IDS.auth.usernameInput',
      'TEST_IDS.auth.passwordInput',
      'TEST_IDS.auth.confirmPasswordInput',
      'TEST_IDS.auth.submitButton',
      'TEST_IDS.auth.errorText',
      'TEST_IDS.auth.demoUserButton',
      'TEST_IDS.header.container',
      'TEST_IDS.header.title',
      'TEST_IDS.header.userBadge',
      'TEST_IDS.header.logoutButton',
      'TEST_IDS.filterBar.container',
      'TEST_IDS.filterBar.searchInput',
      'TEST_IDS.filterBar.clearSearchButton',
      'TEST_IDS.filterBar.filterAll',
      'TEST_IDS.filterBar.filterPending',
      'TEST_IDS.filterBar.filterCompleted',
      'TEST_IDS.taskItem.container',
      'TEST_IDS.taskItem.toggleButton',
      'TEST_IDS.taskItem.title',
      'TEST_IDS.taskItem.description',
      'TEST_IDS.taskItem.editButton',
      'TEST_IDS.taskItem.deleteButton',
      'TEST_IDS.taskItem.photoThumbnail',
      'TEST_IDS.taskModal.container',
      'TEST_IDS.taskModal.titleInput',
      'TEST_IDS.taskModal.descriptionInput',
      'TEST_IDS.taskModal.saveButton',
      'TEST_IDS.taskModal.cancelButton',
      'TEST_IDS.taskModal.captureLocationButton',
      'TEST_IDS.taskModal.errorText',
      'TEST_IDS.photoPicker.container',
      'TEST_IDS.photoPicker.cameraButton',
      'TEST_IDS.photoPicker.galleryButton',
      'TEST_IDS.photoPicker.removeButton',
      'TEST_IDS.photoPicker.previewImage',
      'TEST_IDS.photoPreviewModal.container',
      'TEST_IDS.photoPreviewModal.image',
      'TEST_IDS.photoPreviewModal.closeButton',
      'TEST_IDS.locationBadge.container',
      'TEST_IDS.locationBadge.coordsText',
      'TEST_IDS.locationBadge.openMapButton',
      'TEST_IDS.permissionRationale.container',
      'TEST_IDS.permissionRationale.title',
      'TEST_IDS.permissionRationale.message',
      'TEST_IDS.permissionRationale.confirmButton',
      'TEST_IDS.permissionRationale.cancelButton',
      'TEST_IDS.emptyState.container',
      'TEST_IDS.emptyState.title',
      'TEST_IDS.emptyState.subtitle',
    ];

    const missing = requiredSelectors.filter(
      (selector) => !combinedSource.includes(selector)
    );
    expect(missing).toEqual([]);
  });
});
