// Traces to: L2-038, L2-045, L2-046, L2-047
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { Script } from 'node:vm';

const read = (path) => readFileSync(new URL('../docs/design-system/' + path, import.meta.url), 'utf8');

test('TM-040, TM-042, TM-045: one offline catalog documents each token and supplies the mail screens', () => {
  const css = read('tokens/tokens.css');
  const components = read('assets/components.css');
  const index = read('index.html');
  const guide = read('README.md');
  const documented = new Set();
  assert.match(read('../mocks/assets/tokens.css'), /design-system\/tokens\/tokens.css/);
  assert.match(read('../mocks/assets/ui.css'), /design-system\/assets\/components.css/);
  assert.match(read('../design/tokens.css'), /design-system\/tokens\/tokens.css/);
  for (const selector of ['.composer', '.row__body', '.button', '.toast', '.dialog', '.topbar']) assert.ok(components.includes(selector));
  for (const folder of ['foundations', 'components', 'patterns']) {
    const files = readdirSync(new URL('../docs/design-system/' + folder, import.meta.url)).filter((name) => name.endsWith('.html'));
    assert.ok(files.length >= { foundations: 12, components: 35, patterns: 8 }[folder]);
    for (const file of files) {
      const path = folder + '/' + file;
      const html = read(path);
      assert.ok(index.includes('href="' + path + '"') && guide.includes('](' + path + ')'), path);
      assert.ok(html.includes('../tokens/tokens.css') && html.includes('../assets/components.css'), path);
      if (folder === 'components') {
        for (const id of ['states', 'theming', 'accessibility', 'code', 'sources']) assert.ok(html.includes('id="' + id + '"'), path);
        assert.ok(html.includes('../../mocks/') && html.includes('data-contrast='), path);
      }
      if (folder === 'foundations') {
        for (const [, key] of html.matchAll(/data-token="(--[\w-]+)"/g)) {
          assert.ok(!documented.has(key), 'Duplicate token ' + key);
          documented.add(key);
        }
      }
    }
  }
  assert.deepEqual(documented, new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1])));
  const exported = JSON.parse(read('tokens/tokens.json'));
  assert.ok(JSON.stringify(exported).includes('"$value"'));
});

test('L2-047: the guide scripts parse, so theme switching and contrast ratios can run', () => {
  const scripts = readdirSync(new URL('../docs/design-system/assets', import.meta.url)).filter((name) => name.endsWith('.js'));
  assert.ok(scripts.length);
  // new Script compiles without running: a redeclared name fails here as it does in a browser.
  for (const name of scripts) assert.doesNotThrow(() => new Script(read('assets/' + name)), name);
});
