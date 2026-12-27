import type { Page } from '@playwright/test';

/** Page objects hold the selectors; tests hold the journeys. */
export class HomePage {
  constructor(private readonly page: Page) {}

  async open() {
    await this.page.goto('/');
  }

  title() {
    return this.page.getByRole('heading', { level: 1 });
  }

  horizontalOverflow() {
    return this.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  }
}
