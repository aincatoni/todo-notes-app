import { TEST_IDS } from '../../src/constants/testIds';
import { byTestId } from '../helpers/selectors';

export class TasksPage {
  get mainContainer() {
    return $(byTestId(TEST_IDS.app.mainContainer));
  }

  get fabAddTask() {
    return $(byTestId(TEST_IDS.app.fabAddTask));
  }

  get errorBanner() {
    return $(byTestId(TEST_IDS.app.errorBanner));
  }

  get headerTitle() {
    return $(byTestId(TEST_IDS.header.title));
  }

  get userBadge() {
    return $(byTestId(TEST_IDS.header.userBadge));
  }

  get logoutButton() {
    return $(byTestId(TEST_IDS.header.logoutButton));
  }

  get searchInput() {
    return $(byTestId(TEST_IDS.filterBar.searchInput));
  }

  get clearSearchButton() {
    return $(byTestId(TEST_IDS.filterBar.clearSearchButton));
  }

  get filterAll() {
    return $(byTestId(TEST_IDS.filterBar.filterAll));
  }

  get filterPending() {
    return $(byTestId(TEST_IDS.filterBar.filterPending));
  }

  get filterCompleted() {
    return $(byTestId(TEST_IDS.filterBar.filterCompleted));
  }

  get emptyState() {
    return $(byTestId(TEST_IDS.emptyState.container));
  }

  get emptyStateTitle() {
    return $(byTestId(TEST_IDS.emptyState.title));
  }

  get taskContainers() {
    return $$(byTestId(TEST_IDS.taskItem.container));
  }

  get taskTitles() {
    return $$(byTestId(TEST_IDS.taskItem.title));
  }

  get toggleButtons() {
    return $$(byTestId(TEST_IDS.taskItem.toggleButton));
  }

  get editButtons() {
    return $$(byTestId(TEST_IDS.taskItem.editButton));
  }

  get deleteButtons() {
    return $$(byTestId(TEST_IDS.taskItem.deleteButton));
  }

  get locationCoordsTexts() {
    return $$(byTestId(TEST_IDS.locationBadge.coordsText));
  }

  private async dismissIOSPasswordPromptIfPresent(): Promise<void> {
    if (!driver.isIOS) {
      return;
    }
    const labels = ['Ahora no', 'Not Now', 'Nunca para esta app'];
    for (const label of labels) {
      const btn = $(`~${label}`);
      if (await btn.isDisplayed().catch(() => false)) {
        await btn.click().catch(() => {});
        await driver.pause(200);
        return;
      }
    }
  }

  async waitForScreen(): Promise<void> {
    await driver.waitUntil(
      async () => {
        await this.dismissIOSPasswordPromptIfPresent();
        const logoutVisible = await $(byTestId(TEST_IDS.header.logoutButton))
          .isDisplayed()
          .catch(() => false);
        const titleVisible = await $(byTestId(TEST_IDS.header.title))
          .isDisplayed()
          .catch(() => false);
        return logoutVisible && titleVisible;
      },
      {
        timeout: 20000,
        interval: 250,
        timeoutMsg: 'TasksPage header (logoutButton/headerTitle) not displayed after 20s',
      }
    );
    await driver.waitUntil(
      async () =>
        (await $(byTestId(TEST_IDS.emptyState.title)).isDisplayed().catch(() => false)) ||
        (await $$(byTestId(TEST_IDS.taskItem.title)).length) > 0,
      { timeout: 10000, interval: 200 }
    );
  }

  async openNewTaskModal(): Promise<void> {
    await this.fabAddTask.waitForDisplayed({ timeout: 5000 });
    await this.fabAddTask.click();
  }

  async logout(): Promise<void> {
    await this.logoutButton.waitForDisplayed({ timeout: 5000 });
    await this.logoutButton.click();
  }

  async search(query: string): Promise<void> {
    await this.searchInput.waitForDisplayed({ timeout: 5000 });
    await this.searchInput.setValue(query);
  }

  async clearSearch(): Promise<void> {
    if (await this.clearSearchButton.isDisplayed().catch(() => false)) {
      await this.clearSearchButton.click();
    } else {
      await this.searchInput.setValue('');
    }
  }

  async confirmNativeDeleteAlert(): Promise<void> {
    if (driver.isAndroid) {
      const confirmBtn = $('android=new UiSelector().resourceId("android:id/button1")');
      await confirmBtn.waitForDisplayed({ timeout: 5000 });
      await confirmBtn.click();
    } else {
      await driver.waitUntil(
        async () => {
          try {
            await driver.getAlertText();
            return true;
          } catch {
            return false;
          }
        },
        { timeout: 5000, interval: 150 }
      );
      await driver.acceptAlert().catch(async () => {
        const confirmBtn = $('~Eliminar');
        if (await confirmBtn.isDisplayed().catch(() => false)) {
          await confirmBtn.click();
        }
      });
    }
  }
}
