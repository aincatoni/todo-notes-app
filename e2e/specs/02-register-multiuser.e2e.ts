import { expect } from 'expect-webdriverio';
import { LoginPage } from '../pages/LoginPage';
import { TasksPage } from '../pages/TasksPage';
import { TaskModalPage } from '../pages/TaskModalPage';
import { saveEvidenceScreenshot } from '../helpers/evidence';

describe('E2E-02: Register & Multi-User Isolation', () => {
  const loginPage = new LoginPage();
  const tasksPage = new TasksPage();
  const modalPage = new TaskModalPage();

  it('aisla tareas entre Usuario A y Usuario B', async () => {
    const suffix = Date.now();
    const userA = `userA_${suffix}`;
    const userB = `userB_${suffix}`;
    const taskTitleA = `Tarea exclusiva A ${suffix}`;

    // Usuario A se registra y crea una tarea
    await loginPage.waitForScreen();
    await loginPage.register(userA, 'PassA123!');
    await tasksPage.waitForScreen();

    await tasksPage.openNewTaskModal();
    await modalPage.saveTask(taskTitleA, 'Detalle privado de A');
    await tasksPage.waitForScreen();

    const titlesA = await tasksPage.taskTitles.map((el) => el.getText());
    expect(titlesA).toContain(taskTitleA);

    // Usuario A cierra sesión; Usuario B se registra y NO debe ver la tarea de A
    await tasksPage.logout();
    await loginPage.waitForScreen();
    await loginPage.register(userB, 'PassB123!');
    await tasksPage.waitForScreen();

    const titlesB = await tasksPage.taskTitles.map((el) => el.getText());
    expect(titlesB).not.toContain(taskTitleA);

    // Usuario A regresa y conserva su tarea
    await tasksPage.logout();
    await loginPage.waitForScreen();
    await loginPage.login(userA, 'PassA123!');
    await tasksPage.waitForScreen();

    const titlesAReturn = await tasksPage.taskTitles.map((el) => el.getText());
    expect(titlesAReturn).toContain(taskTitleA);

    await saveEvidenceScreenshot('02-register-multiuser');
    await tasksPage.logout();
  });
});
