// The component library keeps up with the design system's catalog (TM-040, TM-041, TM-042).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkComponents, storySlug } from '../scripts/check-components.mjs';

const chip = { id: 'chip', variants: ['Filter', 'Label left'], extra: ['no results'] };
const lib = 'web/projects/components';

const table = (...rows) => [
  '## Components',
  '',
  '| Component | Variants | States | Keyboard | Tests | Story | Status |',
  '| --- | --- | --- | --- | --- | --- | --- |',
  ...rows.map(([id, status]) => `| ${id} | a | b | c | d | e | ${status} |`),
  '',
  '## Open items',
  '',
  '| not | a | component | row |',
].join('\n');

const complete = {
  [`${lib}/src/lib/chip/chip.ts`]: 'export class Chip {}',
  [`${lib}/src/lib/chip/chip.html`]: '',
  [`${lib}/src/lib/chip/chip.scss`]: '',
  [`${lib}/src/lib/chip/chip.spec.ts`]: "it('toggles (TM-041)', () => {});",
  [`${lib}/src/public-api.ts`]: "export * from './lib/chip/chip';",
  [`${lib}/gallery/src/registry.ts`]: "export const registry = { 'chip': () => import('./stories/chip/chip.stories') };",
  [`${lib}/gallery/src/stories/chip/chip.stories.ts`]: '',
  [`${lib}/gallery/src/stories/chip/stories.json`]: '{"variants":["filter","label-left"],"states":["no-results"]}',
};

async function check(status, files = complete, components = [chip], rows = [['chip', status]]) {
  const root = mkdtempSync(path.join(tmpdir(), 'tutti-mail-coverage-'));
  try {
    for (const [file, content] of Object.entries({ [`${lib}/COVERAGE.md`]: table(...rows), ...files })) {
      mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      writeFileSync(path.join(root, file), content);
    }
    return await checkComponents(root, components);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const without = (file) => Object.fromEntries(Object.entries(complete).filter(([name]) => !name.endsWith(file)));

test('story names are addresses', () => {
  assert.deepEqual(['Label left', 'no results', '404'].map(storySlug), ['label-left', 'no-results', '404']);
});

test('a complete component marked done passes', async () => {
  assert.deepEqual(await check('done'), { failures: [], open: [], stale: [] });
});

test('a catalog component with no row fails', async () => {
  const { failures } = await check('done', complete, [chip, { id: 'badge', variants: ['Info'], extra: [] }]);
  assert.deepEqual(failures, ['badge: no row in COVERAGE.md']);
});

test('an open component is reported, not failed', async () => {
  assert.deepEqual(await check('open', {}), { failures: [], open: ['chip'], stale: [] });
});

test('a row for a component that left the catalog is reported', async () => {
  const { failures, stale } = await check('open', {}, [], [['chip', 'open']]);
  assert.deepEqual([failures, stale], [[], ['chip']]);
});

test('a repeated row or an unknown status fails', async () => {
  assert.match((await check('open', {}, [chip], [['chip', 'open'], ['chip', 'open']])).failures[0], /more than one row/);
  assert.match((await check('nearly')).failures[0], /status must be open or done/);
});

for (const file of ['chip.ts', 'chip.html', 'chip.scss', 'chip.spec.ts', 'chip.stories.ts', 'stories.json', 'registry.ts']) {
  test(`done without ${file} fails`, async () => {
    assert.ok((await check('done', without(`/${file}`))).failures.length > 0);
  });
}

test('done without an export fails', async () => {
  const { failures } = await check('done', { ...complete, [`${lib}/src/public-api.ts`]: '' });
  assert.match(failures.join(), /not exported/);
});

test('done with tests that name no requirement fails', async () => {
  const { failures } = await check('done', { ...complete, [`${lib}/src/lib/chip/chip.spec.ts`]: "it('toggles')" });
  assert.match(failures.join(), /names no requirement/);
});

test('done with a variant or state that has no story fails', async () => {
  const stories = { [`${lib}/gallery/src/stories/chip/stories.json`]: '{"variants":["filter"],"states":[]}' };
  const { failures } = await check('done', { ...complete, ...stories });
  assert.deepEqual(failures, ['chip: no story for variant label-left', 'chip: no story for state no-results']);
});

test("the repository's library agrees with the catalog", async () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const { failures } = await checkComponents(root);
  assert.deepEqual(failures, []);
});

test("the library's icons are the design's icon set (TM-044, TM-045)", async () => {
  const { generate } = await import('../web/projects/components/scripts/icons.mjs');
  const icons = readFileSync(new URL('../web/projects/components/src/lib/icon/icons.ts', import.meta.url), 'utf8');
  assert.equal(icons.replaceAll('\r\n', '\n'), generate(), 'Run: node web/projects/components/scripts/icons.mjs');
});
