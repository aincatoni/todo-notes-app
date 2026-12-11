import { expect } from 'expect-webdriverio';
import { LoginPage } from '../pages/LoginPage';
import { TasksPage } from '../pages/TasksPage';
import { TaskModalPage } from '../pages/TaskModalPage';
import { saveEvidenceScreenshot } from '../helpers/evidence';

describe('E2E-04: Filter & Search', () => {
  const loginPage = new LoginPage();
  const tasksPage = new TasksPage();
  const modalPage = new TaskModalPage();

  it('filtra por estado (Todas/Pendientes/Completadas) y búsqueda en vivo', async () => {
    const user = `filter_${Date.now()}`;

    await loginPage.waitForScreen();
    await loginPage.register(user, 'FilterPass123!');
    await tasksPage.waitForScreen();

    await tasksPage.openNewTaskModal();
    await modalPage.saveTask('Comprar agua mineral');
    await tasksPage.waitForScreen();

    await tasksPage.openNewTaskModal();
    await modalPage.saveTask('Estudiar Appium');
    await tasksPage.waitForScreen();

    // Completar la primera tarea visible
    await tasksPage.toggleButtons[0].click();

    // Filtrar por Completadas
    await tasksPage.filterCompleted.click();
    await driver.waitUntil(
      async () => (await tasksPage.taskTitles).length === 1,
      { timeout: 5000, interval: 150 }
    );
    const completedTitle = await tasksPage.taskTitles[0].getText();
    expect((await tasksPage.taskTitles).length).toBe(1);

    // Filtrar por Pendientes (esperar a que cambie respecto a la tarea completada)
    await tasksPage.filterPending.click();
    await driver.waitUntil(
      async () => {
        const titles = await tasksPage.taskTitles;
        if (titles.length !== 1) return false;
        const text = await titles[0].getText().catch(() => '');
        return text.length > 0 && text !== completedTitle;
      },
      { timeout: 5000, interval: 150 }
    );
    expect((await tasksPage.taskTitles).length).toBe(1);

    // Volver a Todas y buscar "agua"
    await tasksPage.filterAll.click();
    await tasksPage.search('agua');
    await driver.waitUntil(
      async () => (await tasksPage.taskTitles).length === 1,
      { timeout: 5000, interval: 150 }
    );
    const searchTitles = await tasksPage.taskTitles.map((el) => el.getText());
    expect(searchTitles.length).toBe(1);
    expect(searchTitles[0].toLowerCase()).toContain('agua');

    // Limpiar búsqueda restaura las 2 tareas
    await tasksPage.clearSearch();
    await driver.waitUntil(
      async () => (await tasksPage.taskTitles).length === 2,
      { timeout: 5000, interval: 150 }
    );
    expect((await tasksPage.taskTitles).length).toBe(2);

    await saveEvidenceScreenshot('04-filter-search');
    await tasksPage.logout();
  });
});
