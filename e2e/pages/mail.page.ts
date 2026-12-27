import type { Page } from '@playwright/test';

/** Page objects hold the selectors; tests hold the journeys. */
export class MailPage {
  constructor(readonly page: Page) {}

  open(path = '/inbox') {
    return this.page.goto(path);
  }

  title() {
    return this.page.getByRole('heading', { level: 1 });
  }

  rows() {
    return this.page.locator('.row:not(.row--skeleton)');
  }

  row(text: string | RegExp) {
    return this.rows().filter({ hasText: text });
  }

  openRow(text: string | RegExp) {
    return this.row(text).locator('.row__link').click();
  }

  thread() {
    return this.page.getByRole('region', { name: 'Conversation' });
  }

  composer() {
    // Named for the subject once there is one.
    return this.page.locator('dialog.composer');
  }

  toast() {
    return this.page.locator('.toast');
  }

  async write(to: string, subject: string, body: string) {
    const composer = this.composer();
    await composer.getByRole('combobox', { name: 'To' }).fill(to);
    await composer.getByRole('combobox', { name: 'To' }).press('Enter');
    await composer.getByLabel('Subject').fill(subject);
    await composer.getByRole('textbox', { name: 'Message' }).fill(body);
  }

  send() {
    return this.composer().getByRole('button', { name: 'Send' }).click();
  }

  async search(query: string) {
    const box = this.page.getByRole('combobox', { name: 'Search mail' });
    await box.fill(query);
    await box.press('Enter');
  }

  horizontalOverflow() {
    return this.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  }
}
