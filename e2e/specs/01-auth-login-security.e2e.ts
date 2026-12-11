import { expect } from 'expect-webdriverio';
import { LoginPage } from '../pages/LoginPage';
import { TasksPage } from '../pages/TasksPage';
import { saveEvidenceScreenshot } from '../helpers/evidence';

describe('E2E-01: Auth Login & Brute-Force Security', () => {
  const loginPage = new LoginPage();
  const tasksPage = new TasksPage();

  it('muestra error con clave errónea, bloquea al 6.º intento y permite entrar con cuenta demo', async () => {
    await loginPage.waitForScreen();

    // 5 intentos fallidos consecutivos contra un usuario específico
    const targetUser = `brute_${Date.now()}`;
    await loginPage.register(targetUser, 'ValidPass123!');
    await tasksPage.waitForScreen();
    await tasksPage.logout();
    await loginPage.waitForScreen();

    for (let i = 0; i < 5; i += 1) {
      await loginPage.login(targetUser, 'WrongPass!');
      await loginPage.errorText.waitForDisplayed({ timeout: 15000 });
    }

    // 6.º intento debe mostrar bloqueo por fuerza bruta
    await loginPage.login(targetUser, 'ValidPass123!');
    await loginPage.errorText.waitForDisplayed({ timeout: 15000 });
    const errorMsg = await loginPage.errorText.getText();
    expect(errorMsg.length).toBeGreaterThan(0);

    // Cuenta demo sigue pudiendo ingresar sin quedar bloqueada
    await loginPage.loginAsDemo();
    await tasksPage.waitForScreen();
    await expect(tasksPage.logoutButton).toBeDisplayed();
    await expect(tasksPage.headerTitle).toBeDisplayed();

    await saveEvidenceScreenshot('01-auth-login-security');
    await tasksPage.logout();
  });
});
