// The design tokens stay readable in both themes (TM-042).
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

test('every design colour pair meets its contrast ratio (TM-042)', () => {
  execFileSync(process.execPath, [fileURLToPath(new URL('../docs/design/check-contrast.mjs', import.meta.url))], { stdio: 'pipe' });
});
