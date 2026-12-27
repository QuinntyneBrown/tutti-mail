// Draws the installed app's PNG icons from docs/design/brand, with the browser the tests use:
// node web/scripts/app-icons.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const brand = new URL('../../docs/design/brand/', import.meta.url);
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, source, size] of [
  ['icon-192.png', 'app-icon.svg', 192],
  ['icon-512.png', 'app-icon.svg', 512],
  ['icon-maskable-512.png', 'app-icon-maskable.svg', 512],
]) {
  await page.setViewportSize({ width: size, height: size });
  const svg = readFileSync(new URL(source, brand), 'utf8').replace('<svg ', `<svg width="${size}" height="${size}" `);
  await page.setContent(`<style>body{margin:0}</style>${svg}`);
  writeFileSync(new URL(`../public/${name}`, import.meta.url), await page.screenshot({ omitBackground: true }));
}
await browser.close();
