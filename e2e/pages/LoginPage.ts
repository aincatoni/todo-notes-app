import { TEST_IDS } from '../../src/constants/testIds';
import { byTestId } from '../helpers/selectors';

export class LoginPage {
  get screen() {
    return $(byTestId(TEST_IDS.auth.screen));
  }

  get modeLoginTab() {
    return $(byTestId(TEST_IDS.auth.modeLoginTab));
  }

  get modeRegisterTab() {
    return $(byTestId(TEST_IDS.auth.modeRegisterTab));
  }

  get usernameInput() {
    return $(byTestId(TEST_IDS.auth.usernameInput));
  }

  get passwordInput() {
    return $(byTestId(TEST_IDS.auth.passwordInput));
  }

  get confirmPasswordInput() {
    return $(byTestId(TEST_IDS.auth.confirmPasswordInput));
  }

  get submitButton() {
    return $(byTestId(TEST_IDS.auth.submitButton));
  }

  get errorText() {
    return $(byTestId(TEST_IDS.auth.errorText));
  }

  get demoUserButton() {
    return $(byTestId(TEST_IDS.auth.demoUserButton));
  }

  async waitForScreen(): Promise<void> {
    await this.usernameInput.waitForDisplayed({ timeout: 20000 });
  }

  async switchToLogin(): Promise<void> {
    await this.modeLoginTab.waitForDisplayed({ timeout: 5000 });
    await this.modeLoginTab.click();
  }

  async switchToRegister(): Promise<void> {
    await this.modeRegisterTab.waitForDisplayed({ timeout: 5000 });
    await this.modeRegisterTab.click();
  }

  private async dismissKeyboard(): Promise<void> {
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
        keys: ['done', 'Done', 'Listo', 'listo', 'Aceptar', 'OK', 'return', 'Return', 'Intro'],
      })
      .catch(() => {});
    await driver.pause(150);
  }

  private async ensureVisible(element: ReturnType<typeof $>): Promise<void> {
    if (await element.isDisplayed().catch(() => false)) {
      return;
    }
    await this.dismissKeyboard();
    if (driver.isIOS && !(await element.isDisplayed().catch(() => false))) {
      await driver.execute('mobile: scroll', { direction: 'down' }).catch(() => {});
    }
    if (driver.isIOS && !(await element.isDisplayed().catch(() => false))) {
      await driver.execute('mobile: scroll', { direction: 'up' }).catch(() => {});
    }
    await element.waitForDisplayed({ timeout: 5000 });
  }

  private async ensurePasswordVisibleOnIOS(label: string): Promise<void> {
    if (!driver.isIOS) {
      return;
    }
    const toggle = $(`~${label}`);
    if (await toggle.isDisplayed().catch(() => false)) {
      await toggle.click();
    }
  }

  private async typeText(
    element: ReturnType<typeof $>,
    value: string
  ): Promise<void> {
    await this.ensureVisible(element);
    await element.click();
    await element.clearValue();
    await element.setValue(value);
  }

  async login(username: string, password: string): Promise<void> {
    await this.waitForScreen();
    await this.typeText(this.usernameInput, username);
    await this.ensurePasswordVisibleOnIOS('Mostrar contraseña');
    await this.typeText(this.passwordInput, password);
    await this.dismissKeyboard();
    await this.ensureVisible(this.submitButton);
    await this.submitButton.click();
  }

  async register(username: string, password: string, confirmPassword?: string): Promise<void> {
    await this.switchToRegister();
    await this.typeText(this.usernameInput, username);
    await this.ensurePasswordVisibleOnIOS('Mostrar contraseña');
    await this.typeText(this.passwordInput, password);
    await this.ensureVisible(this.confirmPasswordInput);
    await this.ensurePasswordVisibleOnIOS('Mostrar confirmación de contraseña');
    await this.typeText(this.confirmPasswordInput, confirmPassword ?? password);
    await this.dismissKeyboard();
    await this.ensureVisible(this.submitButton);
    await this.submitButton.click();
  }

  async loginAsDemo(): Promise<void> {
    await this.waitForScreen();
    await this.dismissKeyboard();
    await this.ensureVisible(this.demoUserButton);
    await this.demoUserButton.click();
    await driver.pause(250);
    await this.dismissKeyboard();
    await this.ensureVisible(this.submitButton);
    await this.submitButton.click();
  }
}
