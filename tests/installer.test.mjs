// The install and client scripts can be read by the shells they are for (TM-060). The whole journey runs on
// Windows runners: installer/test/windows-test.ps1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const folder = fileURLToPath(new URL('../installer', import.meta.url));
const scripts = readdirSync(folder, { recursive: true }).filter((file) => /\.(ps1|sh)$/.test(file));

test('scripts are plain ASCII, which Windows PowerShell 5.1 reads correctly', () => {
  assert.ok(scripts.length >= 7);
  for (const script of scripts) {
    assert.doesNotMatch(readFileSync(path.join(folder, script), 'utf8'), /[^\x09\x0a\x20-\x7e]/, script);
  }
});

test('PowerShell scripts parse in every PowerShell on this computer', (t) => {
  const shells = ['pwsh', ...(process.platform === 'win32' ? ['powershell'] : [])]
    .filter((shell) => spawnSync(shell, ['-NoProfile', '-Command', 'exit 0']).status === 0);
  if (!shells.length) return t.skip('No PowerShell here');
  const command = `$bad = @(Get-ChildItem -Recurse -Filter *.ps1 | ForEach-Object {
      $errors = $null
      [void][System.Management.Automation.Language.Parser]::ParseFile($_.FullName, [ref]$null, [ref]$errors)
      $errors | ForEach-Object { "$($_.Extent.File):$($_.Extent.StartLineNumber) $($_.Message)" }
    }); $bad; exit $bad.Count`;
  for (const shell of shells) execFileSync(shell, ['-NoProfile', '-Command', command], { cwd: folder, stdio: 'pipe' });
});

test('the macOS trust script parses, and refuses a server name that is not one', (t) => {
  if (process.platform === 'win32') return t.skip('A macOS script');
  const script = path.join(folder, 'trust-macos.sh');
  execFileSync('bash', ['-n', script]);
  assert.equal(spawnSync('bash', [script, 'name/../..']).status, 2);
});
