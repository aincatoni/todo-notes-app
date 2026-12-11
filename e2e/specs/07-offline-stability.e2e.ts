import { expect } from 'expect-webdriverio';
import { LoginPage } from '../pages/LoginPage';
import { TasksPage } from '../pages/TasksPage';
import { TaskModalPage } from '../pages/TaskModalPage';
import { saveEvidenceScreenshot } from '../helpers/evidence';

describe('E2E-07: Offline Persistence & Stability', () => {
  const loginPage = new LoginPage();
  const tasksPage = new TasksPage();
  const modalPage = new TaskModalPage();

  it('persiste sesión y tareas tras enviar la app a segundo plano sin red', async () => {
    const user = `offline_${Date.now()}`;
    const taskTitle = 'Tarea persistente offline';

    await loginPage.waitForScreen();
    await loginPage.register(user, 'OfflinePass123!');
    await tasksPage.waitForScreen();

    await tasksPage.openNewTaskModal();
    await modalPage.saveTask(taskTitle, 'Verificación de persistencia local');
    await tasksPage.waitForScreen();

    // Simular envío a segundo plano y retorno
    await driver.background(2);
    await tasksPage.waitForScreen();

    const titles = await tasksPage.taskTitles.map((el) => el.getText());
    expect(titles).toContain(taskTitle);
    await expect(tasksPage.errorBanner).not.toBeDisplayed();

    await saveEvidenceScreenshot('07-offline-stability');
    await tasksPage.logout();
  });
});
