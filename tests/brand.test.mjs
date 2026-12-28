// Traces to: L2-045
// One logo everywhere: the product draws what docs/design/brand draws, and nothing keeps an earlier one (TM-044).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (file) => readFileSync(path.join(root, file), 'utf8');
const paths = (svg) => new Set([...svg.matchAll(/ d="([^"]+)"/g)].map((match) => match[1]));

test('TM-044: no earlier logo is drawn anywhere in the repository', () => {
  // Written in halves so that this file does not match itself.
  const earlier = ['M32 9 53 27' + 'V54H11V27Z', 'M160 20 290 100' + 'V220H30V100Z', 'M10 22V64' + 'A16 16 0 0 0 26 80', 'M32 9 54 27' + 'V53H10V27Z'];
  const found = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' })
    .split('\0')
    .filter((file) => file && existsSync(path.join(root, file)) && !/\.(png|ico|woff2)$/.test(file))
    .filter((file) => earlier.some((drawing) => read(file).includes(drawing)));
  assert.deepEqual(found, []);
});

test('TM-044: the web app draws the mark and lockup of the brand files', () => {
  const drawn = paths(read('web/src/app/brand/brand.html'));
  for (const file of ['mark.svg', 'lockup.svg']) {
    for (const d of paths(read(`docs/design/brand/${file}`))) assert.ok(drawn.has(d), `${file}: ${d.slice(0, 30)}`);
  }
  for (const file of ['favicon.svg', 'app-icon.svg', 'app-icon-maskable.svg']) {
    assert.equal(read(`web/public/${file}`), read(`docs/design/brand/${file}`), file);
  }
});

test('TM-044: the web app links a favicon.ico with 16, 32 and 48 pixel pictures and keeps it offline', () => {
  const ico = readFileSync(path.join(root, 'web/public/favicon.ico'));
  assert.deepEqual([ico.readUInt16LE(0), ico.readUInt16LE(2)], [0, 1]);
  const sizes = Array.from({ length: ico.readUInt16LE(4) }, (_, i) => {
    const entry = 6 + 16 * i;
    const png = ico.subarray(ico.readUInt32LE(entry + 12), ico.readUInt32LE(entry + 12) + ico.readUInt32LE(entry + 8));
    assert.equal(png.toString('latin1', 1, 4), 'PNG');
    assert.equal(png.readUInt32BE(16), ico[entry] || 256);
    return png.readUInt32BE(16);
  });
  for (const size of [16, 32, 48]) assert.ok(sizes.includes(size), `${size} px`);
  assert.match(read('web/src/index.html'), /<link rel="icon" href="favicon\.ico" sizes="32x32"/);
  assert.match(read('web/ngsw-config.json'), /"\/favicon\.ico"/);
});
