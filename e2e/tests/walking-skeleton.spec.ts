import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { HomePage } from '../pages/home.page';

// TM-001, TM-042, TM-045
for (const colorScheme of ['light', 'dark'] as const) {
  test(`the server shows an accessible app that loads only from itself (${colorScheme})`, async ({ page, baseURL }) => {
    const elsewhere: string[] = [];
    const errors: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.protocol !== 'data:' && url.origin !== baseURL) elsewhere.push(request.url());
    });
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('pageerror', (error) => errors.push(error.message));
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width: 360, height: 740 });
    const home = new HomePage(page);

    await home.open();

    await expect(home.title()).toHaveText('Tutti Mail');
    expect(await home.horizontalOverflow()).toBeLessThanOrEqual(0);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(errors).toEqual([]);
    expect(elsewhere).toEqual([]);
  });
}
