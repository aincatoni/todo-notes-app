import { TEST_IDS } from '../../src/constants/testIds';
import { byTestId } from '../helpers/selectors';

export class TaskModalPage {
  get container() {
    return $(byTestId(TEST_IDS.taskModal.container));
  }

  get titleInput() {
    return $(byTestId(TEST_IDS.taskModal.titleInput));
  }

  get descriptionInput() {
    return $(byTestId(TEST_IDS.taskModal.descriptionInput));
  }

  get saveButton() {
    return $(byTestId(TEST_IDS.taskModal.saveButton));
  }

  get cancelButton() {
    return $(byTestId(TEST_IDS.taskModal.cancelButton));
  }

  get captureLocationButton() {
    return $(byTestId(TEST_IDS.taskModal.captureLocationButton));
  }

  get errorText() {
    return $(byTestId(TEST_IDS.taskModal.errorText));
  }

  get cameraButton() {
    return $(byTestId(TEST_IDS.photoPicker.cameraButton));
  }

  get galleryButton() {
    return $(byTestId(TEST_IDS.photoPicker.galleryButton));
  }

  get permissionRationaleContainer() {
    return $(byTestId(TEST_IDS.permissionRationale.container));
  }

  get permissionRationaleConfirm() {
    return $(byTestId(TEST_IDS.permissionRationale.confirmButton));
  }

  get permissionRationaleCancel() {
    return $(byTestId(TEST_IDS.permissionRationale.cancelButton));
  }

  async waitForModal(): Promise<void> {
    await this.titleInput.waitForDisplayed({ timeout: 10000 });
  }

  private async hideKeyboardSafe(): Promise<void> {
    if (driver.isAndroid) {
      await driver.hideKeyboard().catch(() => {});
      return;
    }
    const shown = await driver.isKeyboardShown().catch(() => false);
    if (!shown) {
      return;
    }
    await driver
      .execute('mobile: hideKeyboard', {
        keys: ['done', 'Done', 'Listo', 'listo', 'return', 'Return', 'Intro'],
      })
      .catch(() => {});
    if (await driver.isKeyboardShown().catch(() => false)) {
      const modalTitle = $('~Nueva Tarea');
      const editTitle = $('~Editar Tarea');
      if (await modalTitle.isDisplayed().catch(() => false)) {
        await modalTitle.click();
      } else if (await editTitle.isDisplayed().catch(() => false)) {
        await editTitle.click();
      }
    }
  }

  async dismissPostSaveLocationPrompts(): Promise<void> {
    for (let i = 0; i < 2; i += 1) {
      const shown = await this.permissionRationaleCancel
        .waitForDisplayed({ timeout: i === 0 ? 2000 : 800 })
        .then(() => true)
        .catch(() => false);
      if (!shown) {
        break;
      }
      await this.permissionRationaleCancel.click();
      await driver.pause(250);
    }
  }

  async captureLocationInModal(geoOnEnable?: {
    latitude: number;
    longitude: number;
    altitude?: number;
  }): Promise<void> {
    await this.hideKeyboardSafe();

    if (driver.isIOS && !(await this.captureLocationButton.isDisplayed().catch(() => false))) {
      await driver.execute('mobile: scroll', { direction: 'down' }).catch(() => {});
    }

    await this.captureLocationButton.waitForDisplayed({ timeout: 5000 });
    await this.captureLocationButton.click();

    const rationaleShown = await this.permissionRationaleConfirm
      .waitForDisplayed({ timeout: 2500 })
      .then(() => true)
      .catch(() => false);
    if (rationaleShown) {
      await this.permissionRationaleConfirm.click();
    }

    if (driver.isAndroid) {
      const allowBtn = $(
        'android=new UiSelector().resourceIdMatches(".*permission_allow_foreground_only_button|.*permission_allow_button|.*permission_allow_one_time_button")'
      );
      const nativeShown = await allowBtn
        .waitForDisplayed({ timeout: 3000 })
        .then(() => true)
        .catch(() => false);
      if (nativeShown) {
        await allowBtn.click();
      } else {
        await driver.acceptAlert().catch(() => {});
      }

      const accuracyTurnOnBtn = $(
        'android=new UiSelector().resourceId("android:id/button1")'
      );
      const accuracyShown = await accuracyTurnOnBtn
        .waitForDisplayed({ timeout: 3000 })
        .then(() => true)
        .catch(() => false);
      if (accuracyShown) {
        await accuracyTurnOnBtn.click();
        await driver.pause(400);
        if (geoOnEnable) {
          await driver.setGeoLocation(geoOnEnable).catch(() => {});
        }
      }
    } else {
      const alertShown = await driver
        .waitUntil(
          async () => {
            try {
              await driver.getAlertText();
              return true;
            } catch {
              return false;
            }
          },
          { timeout: 3000, interval: 150 }
        )
        .then(() => true)
        .catch(() => false);

      if (alertShown) {
        const buttons = (await driver
          .execute('mobile: alert', { action: 'getButtons' })
          .catch(() => [])) as string[];
        const preferredLabels = [
          'Permitir al usar la app',
          'Allow While Using App',
          'Permitir una vez',
          'Allow Once',
        ];
        const match = preferredLabels.find((label) => buttons.includes(label));
        if (match) {
          await driver
            .execute('mobile: alert', { action: 'accept', buttonLabel: match })
            .catch(() => {});
        } else {
          await driver.acceptAlert().catch(() => {});
        }
      }
    }

    const coordsText = $(byTestId(TEST_IDS.locationBadge.coordsText));
    if (!driver.isAndroid) {
      await coordsText.waitForDisplayed({ timeout: 15000 });
      return;
    }

    // En el emulador Android la primera captura tras activar la ubicación puede
    // agotar el timeout de la app; se reinyecta la coordenada y se reintenta.
    // El aviso de timeout permanece visible durante el reintento, por lo que
    // cada intento espera más que LOCATION_TIMEOUT_MS (10 s) de la app.
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const deadline = Date.now() + 13000;
      while (Date.now() < deadline) {
        if (await coordsText.isDisplayed().catch(() => false)) {
          return;
        }
        if (geoOnEnable) {
          await driver.setGeoLocation(geoOnEnable).catch(() => {});
        }
        await driver.pause(1000);
      }
      if (await coordsText.isDisplayed().catch(() => false)) {
        return;
      }
      await this.captureLocationButton.click().catch(() => {});
      await driver.pause(500);
    }
    await coordsText.waitForDisplayed({ timeout: 5000 });
  }

  async saveTask(title: string, description?: string): Promise<void> {
    await this.waitForModal();
    await this.titleInput.click();
    await this.titleInput.clearValue();
    await this.titleInput.addValue(title);
    if (description !== undefined) {
      await this.descriptionInput.click();
      await this.descriptionInput.clearValue();
      await this.descriptionInput.addValue(description);
    }
    await this.hideKeyboardSafe();
    await this.saveButton.waitForDisplayed({ timeout: 5000 });
    await this.saveButton.click();
    await this.dismissPostSaveLocationPrompts();
  }
}
