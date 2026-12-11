import { expect } from 'expect-webdriverio';
import { LoginPage } from '../pages/LoginPage';

describe('Smoke Test E2E — Fase 5', () => {
  it('abre la aplicación y muestra LoginScreen', async () => {
    const loginPage = new LoginPage();
    await loginPage.waitForScreen();
    await expect(loginPage.usernameInput).toBeDisplayed();
    await expect(loginPage.passwordInput).toBeDisplayed();
    await expect(loginPage.submitButton).toBeDisplayed();
  });
});
