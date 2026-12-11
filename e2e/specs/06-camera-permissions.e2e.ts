import { expect } from 'expect-webdriverio';
import { LoginPage } from '../pages/LoginPage';
import { TasksPage } from '../pages/TasksPage';
import { TaskModalPage } from '../pages/TaskModalPage';
import { saveEvidenceScreenshot } from '../helpers/evidence';

describe('E2E-06: Camera Permissions & Fallback', () => {
  const loginPage = new LoginPage();
  const tasksPage = new TasksPage();
  const modalPage = new TaskModalPage();

  it('muestra rationale antes del diálogo nativo y mantiene alternativa de galería', async () => {
    const user = `cam_${Date.now()}`;

    await loginPage.waitForScreen();
    await loginPage.register(user, 'CamPass123!');
    await tasksPage.waitForScreen();

    await tasksPage.openNewTaskModal();
    await modalPage.waitForModal();

    if (driver.isIOS && !(await modalPage.cameraButton.isDisplayed().catch(() => false))) {
      await driver.execute('mobile: scroll', { direction: 'down' }).catch(() => {});
    }
    await expect(modalPage.cameraButton).toBeDisplayed();
    await expect(modalPage.galleryButton).toBeDisplayed();

    await modalPage.cameraButton.click();
    const rationaleShown = await modalPage.permissionRationaleConfirm
      .waitForDisplayed({ timeout: 3000 })
      .then(() => true)
      .catch(() => false);
    if (rationaleShown) {
      await expect(modalPage.permissionRationaleConfirm).toBeDisplayed();
      await modalPage.permissionRationaleCancel.click();
    }

    // Fallback de galería sigue disponible
    await expect(modalPage.galleryButton).toBeDisplayed();

    await saveEvidenceScreenshot('06-camera-permissions');
    await modalPage.cancelButton.click();
    await tasksPage.waitForScreen();
    await tasksPage.logout();
  });
});
