#!/usr/bin/env node
// Compares the design system's catalog with the Angular component library, offline.
// A component without a row in COVERAGE.md fails. A row marked done fails without its folder, export,
// spec or a story for every variant and state. A row marked open is only reported.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const library = 'web/projects/components';

export const storySlug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** The component rows of the "## Components" table: the first cell is the id, the last the status. */
function rows(markdown) {
  const section = markdown.split(/^## /m).find((part) => part.startsWith('Components')) ?? '';
  return section
    .split('\n')
    .filter((line) => line.startsWith('|'))
    .slice(2)
    .map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()))
    .map((cells) => ({ id: cells[0], status: cells.at(-1) }));
}

function missingFromDone(root, { id, variants, extra }) {
  const file = (name) => path.join(root, library, name);
  const read = (name) => (existsSync(file(name)) ? readFileSync(file(name), 'utf8') : '');
  const missing = [];
  for (const extension of ['ts', 'html', 'scss', 'spec.ts']) {
    const name = `src/lib/${id}/${id}.${extension}`;
    if (!existsSync(file(name))) missing.push(`no ${name}`);
  }
  if (!new RegExp(`^export .* from '\\./lib/${id}/`, 'm').test(read('src/public-api.ts'))) {
    missing.push('not exported from src/public-api.ts');
  }
  const spec = `src/lib/${id}/${id}.spec.ts`;
  if (existsSync(file(spec)) && !/\b(TM|L2)-\d{3}\b/.test(read(spec))) missing.push(`${spec} names no requirement`);

  const folder = `gallery/src/stories/${id}`;
  if (!existsSync(file(`${folder}/${id}.stories.ts`))) missing.push(`no ${folder}/${id}.stories.ts`);
  if (!read('gallery/src/registry.ts').includes(`'${id}':`)) missing.push('not in gallery/src/registry.ts');
  if (!existsSync(file(`${folder}/stories.json`))) return [...missing, `no ${folder}/stories.json`];
  const stories = JSON.parse(read(`${folder}/stories.json`));
  for (const [kind, names] of [['variant', variants], ['state', extra]]) {
    for (const slug of names.map(storySlug)) {
      if (!stories[`${kind}s`]?.includes(slug)) missing.push(`no story for ${kind} ${slug}`);
    }
  }
  return missing;
}

export async function checkComponents(root, components) {
  components ??= (await import(pathToFileURL(path.join(root, 'docs/design-system/src/catalog.mjs')).href)).components;
  const table = rows(readFileSync(path.join(root, library, 'COVERAGE.md'), 'utf8'));
  const failures = [];
  const open = [];
  for (const component of components) {
    const found = table.filter((row) => row.id === component.id);
    const report = (problem) => failures.push(`${component.id}: ${problem}`);
    if (found.length === 0) report('no row in COVERAGE.md');
    else if (found.length > 1) report('more than one row in COVERAGE.md');
    else if (found[0].status === 'open') open.push(component.id);
    else if (found[0].status === 'done') missingFromDone(root, component).forEach(report);
    else report(`status must be open or done, not "${found[0].status}"`);
  }
  const known = new Set(components.map((component) => component.id));
  return { failures, open, stale: table.filter((row) => !known.has(row.id)).map((row) => row.id) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { failures, open, stale } = await checkComponents(fileURLToPath(new URL('..', import.meta.url)));
  if (open.length) console.log(`Open (${open.length}): ${open.join(', ')}`);
  if (stale.length) console.log(`No longer in the catalog, remove the row: ${stale.join(', ')}`);
  failures.forEach((failure) => console.error(failure));
  if (failures.length) process.exit(1);
  console.log('The component library agrees with the catalog.');
}
