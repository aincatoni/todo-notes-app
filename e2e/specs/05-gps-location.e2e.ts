import { expect } from 'expect-webdriverio';
import { LoginPage } from '../pages/LoginPage';
import { TasksPage } from '../pages/TasksPage';
import { TaskModalPage } from '../pages/TaskModalPage';
import { saveEvidenceScreenshot } from '../helpers/evidence';

describe('E2E-05: GPS Location Simulation', () => {
  const loginPage = new LoginPage();
  const tasksPage = new TasksPage();
  const modalPage = new TaskModalPage();

  it('inyecta coordenadas GPS en emulador, las muestra en tarjeta y permanecen inmutables al editar', async () => {
    const user = `gps_${Date.now()}`;
    const mockGeo = {
      latitude: -33.4489,
      longitude: -70.6693,
      altitude: 520,
    };

    await driver.setGeoLocation(mockGeo);

    await loginPage.waitForScreen();
    await loginPage.register(user, 'GpsPass123!');
    await tasksPage.waitForScreen();

    await tasksPage.openNewTaskModal();
    await modalPage.waitForModal();
    await modalPage.titleInput.setValue('Visita en terreno');
    await modalPage.captureLocationInModal(mockGeo);

    await modalPage.saveButton.click();
    await tasksPage.waitForScreen();

    const coordsBefore = await tasksPage.locationCoordsTexts.map((el) => el.getText());
    expect(coordsBefore.length).toBeGreaterThan(0);
    await tasksPage.editButtons[0].click();
    await modalPage.saveTask('Visita en terreno (editada)');
    await tasksPage.waitForScreen();

    const coordsAfter = await tasksPage.locationCoordsTexts.map((el) => el.getText());
    expect(coordsAfter).toEqual(coordsBefore);

    await saveEvidenceScreenshot('05-gps-location');
    await tasksPage.logout();
  });
});
