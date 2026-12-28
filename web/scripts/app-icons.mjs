// Draws the raster pictures from docs/design/brand, with the browser the tests use: the installed app's PNG
// icons, favicon.ico and the social preview. Run after make.mjs:
// node web/scripts/app-icons.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const brand = new URL('../../docs/design/brand/', import.meta.url);
const read = (name) => readFileSync(new URL(name, brand), 'utf8');
const sized = (svg, width, height = width) =>
  svg.replace(/^<svg ([^>]*?)(?: width="\d+" height="\d+")? viewBox/, `<svg $1 width="${width}" height="${height}" viewBox`);

const browser = await chromium.launch();
const page = await browser.newPage({ colorScheme: 'light' });
async function draw(html, width, height = width) {
  await page.setViewportSize({ width, height });
  await page.setContent(`<style>body{margin:0}svg{display:block}</style>${html}`);
  await page.evaluate(() => document.fonts.ready);
  return page.screenshot({ omitBackground: true });
}

for (const [name, source, size] of [
  ['icon-192.png', 'app-icon.svg', 192],
  ['icon-512.png', 'app-icon.svg', 512],
  ['icon-maskable-512.png', 'app-icon-maskable.svg', 512],
]) writeFileSync(new URL(`../public/${name}`, import.meta.url), await draw(sized(read(source), size), size));

// favicon.ico is for places that cannot use favicon.svg, so it cannot follow the theme. Under 32 px, where the
// app icon is not used, it is the small mark all in one colour, Signal, which shows on light and dark alike.
const oneColour = read('favicon.svg').replace(/<style>.*<\/style>/, '<style>path{fill:#e8432a}</style>');
const pictures = [];
for (const size of [16, 24, 32, 48, 64, 256]) pictures.push([size, await draw(sized(size < 32 ? oneColour : read('app-icon.svg'), size), size)]);
// An .ico is a short directory followed by the pictures, here as PNG.
const directory = Buffer.alloc(6 + 16 * pictures.length);
directory.writeUInt16LE(1, 2);
directory.writeUInt16LE(pictures.length, 4);
let offset = directory.length;
pictures.forEach(([size, png], i) => {
  const entry = 6 + 16 * i;
  directory.writeUInt8(size % 256, entry);
  directory.writeUInt8(size % 256, entry + 1);
  directory.writeUInt16LE(1, entry + 4);
  directory.writeUInt16LE(32, entry + 6);
  directory.writeUInt32LE(png.length, entry + 8);
  directory.writeUInt32LE(offset, entry + 12);
  offset += png.length;
});
writeFileSync(new URL('../public/favicon.ico', import.meta.url), Buffer.concat([directory, ...pictures.map(([, png]) => png)]));

// The social preview, as the Magic Patterns "Social Preview" frame draws it: 1200 × 630, on the night ground.
const inter = readFileSync(new URL('../fonts/inter-latin-wght-normal.woff2', brand)).toString('base64');
const night = (name) => read(name).replace(/<style>.*<\/style>/, '<style>.lockup__node{fill:#e8432a}.lockup__ink{fill:#f4f1ec}</style>');
writeFileSync(new URL('social-preview.png', brand), await draw(`<style>
@font-face{font-family:Inter;font-weight:100 900;src:url(data:font/woff2;base64,${inter}) format('woff2')}
main{position:relative;width:1200px;height:630px;overflow:hidden;background:#0e0d12;color:#f4f1ec;font-family:Inter}
.mark{position:absolute;right:14px;top:72px}
.lockup{position:absolute;left:72px;top:72px}
p{position:absolute;left:72px;bottom:72px;max-width:9ch;margin:0;font-size:76px;font-weight:600;line-height:1.04;letter-spacing:-.035em}
</style><main><div class="mark">${sized(night('mark.svg'), 640)}</div>
<div class="lockup">${sized(night('lockup.svg'), 425, 72)}</div><p>Mail that never leaves home.</p></main>`, 1200, 630));
await browser.close();
