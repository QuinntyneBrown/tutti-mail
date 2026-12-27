#!/usr/bin/env node
// `npm test`: every check, the same on macOS, Windows and CI. Stops at the first that fails.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const npm = process.env.npm_execpath;
if (!npm) {
  console.error('Run this as: npm test');
  process.exit(1);
}
const node = (...args) => [process.execPath, args];
const solution = 'server/TuttiMail.slnx';

// No tool may report anything to the outside.
process.env.NG_CLI_ANALYTICS = 'false';
process.env.DOTNET_CLI_TELEMETRY_OPTOUT = '1';

const run = (name, [command, args], cwd = root) => {
  console.log(`\n=== ${name} ===`);
  if (spawnSync(command, args, { cwd, stdio: 'inherit' }).status !== 0) {
    console.error(`\nFailed: ${name}`);
    process.exit(1);
  }
};

if (!existsSync(path.join(root, 'node_modules', '@playwright', 'test'))) run('Install packages', node(npm, 'ci'));
const angular = createRequire(path.join(root, 'web', 'package.json')).resolve('@angular/cli/bin/ng.js');
const web = path.join(root, 'web');

run('Repository rules', node('--test', 'tests/*.test.mjs'));
run('Alignment', node('scripts/check-alignment.mjs'));
run('.NET format', ['dotnet', ['format', solution, '--verify-no-changes']]);
// One test project at a time: the search timing budget is measured without the others' servers competing.
run('.NET tests', ['dotnet', ['test', solution, '--configuration', 'Release', '--nologo', '-m:1']]);
run('Web unit tests', node(angular, 'test', '--watch=false'), web);
run('Web build', node(angular, 'build'), web);
// The component library has its own Angular workspace, so that building the app builds only the app.
const components = path.join(web, 'projects', 'components');
run('Component coverage', node('scripts/check-components.mjs'));
run('Component library tests', node(angular, 'test', 'components', '--watch=false'), components);
run('Component library build', node(angular, 'build', 'components'), components);
run('Component gallery tests', node(angular, 'test', 'gallery', '--watch=false'), components);
run('Component gallery build', node(angular, 'build', 'gallery'), components);
run('Browser tests', node('e2e/run.mjs'));
console.log('\nAll checks passed.');
