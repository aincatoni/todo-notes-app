import { expect } from 'expect-webdriverio';
import { LoginPage } from '../pages/LoginPage';
import { TasksPage } from '../pages/TasksPage';
import { TaskModalPage } from '../pages/TaskModalPage';
import { saveEvidenceScreenshot } from '../helpers/evidence';

describe('E2E-03: Tasks CRUD', () => {
  const loginPage = new LoginPage();
  const tasksPage = new TasksPage();
  const modalPage = new TaskModalPage();

  it('crea, completa, edita y elimina una tarea con confirmación', async () => {
    const user = `crud_${Date.now()}`;
    const initialTitle = 'Comprar leche';
    const editedTitle = 'Comprar leche descremada';

    await loginPage.waitForScreen();
    await loginPage.register(user, 'CrudPass123!');
    await tasksPage.waitForScreen();

    // Crear
    await tasksPage.openNewTaskModal();
    await modalPage.saveTask(initialTitle, 'Supermercado');
    await tasksPage.waitForScreen();
    expect(await tasksPage.taskTitles.map((el) => el.getText())).toContain(initialTitle);

    // Completar
    await tasksPage.toggleButtons[0].click();

    // Editar
    await tasksPage.editButtons[0].click();
    await modalPage.saveTask(editedTitle, 'Supermercado central');
    await tasksPage.waitForScreen();
    expect(await tasksPage.taskTitles.map((el) => el.getText())).toContain(editedTitle);

    await saveEvidenceScreenshot('03-tasks-crud');

    // Eliminar con confirmación nativa
    await tasksPage.deleteButtons[0].click();
    await tasksPage.confirmNativeDeleteAlert();

    await tasksPage.emptyStateTitle.waitForDisplayed({ timeout: 5000 });
    await expect(tasksPage.emptyStateTitle).toBeDisplayed();
    await tasksPage.logout();
  });
});
