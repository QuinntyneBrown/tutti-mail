// Traces to: L2-038, L2-045, L2-046, L2-047
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../docs/mocks/' + path, import.meta.url), 'utf8');

test('TM-040, TM-042, TM-045: gallery links open standalone, themed mail states from disk', () => {
  const { screens } = JSON.parse(read('manifest.json'));
  const gallery = read('index.html');
  const requirements = read('../requirements.md');
  const details = read('../specs/L2.md');
  for (const id of ['setup', 'signin', 'inbox', 'conversation', 'search', 'compose', 'palette', 'shortcuts', 'apps', 'people', 'labels', 'connect']) {
    assert.ok(screens.some((screen) => screen.id === id), id);
  }
  for (const { id, kind, states, requirements: ids, opens_from, route, not_applicable = {} } of screens) {
    if (kind === 'page') assert.ok(route.startsWith('/'), id);
    else assert.ok(screens.some((s) => s.id === opens_from && s.kind === 'page'), id);
    assert.ok(ids.some((req) => req.startsWith('L2-')) && ids.some((req) => req.startsWith('TM-')), id);
    assert.ok(ids.every((req) => req.startsWith('L2-') ? details.includes('## ' + req + ':') : requirements.includes('### ' + req + ' ')), id);
    const required = { page: ['default', 'loading', 'empty', 'error'], dialog: ['default', 'busy', 'invalid'], notification: ['info', 'success', 'warning', 'danger'] };
    for (const name of required[kind]) assert.ok(states.includes(name) || not_applicable[name]?.trim(), id + '/' + name);
    for (const state of states) {
      const path = `${kind}s/${id}/${state}.html`;
      assert.ok(gallery.includes(`href="${path}"`), path);
      const html = read(path);
      for (const [key, value] of Object.entries({ screen: id, kind, state, requirements: ids.join(' ') })) {
        assert.ok(html.includes(`name="mock:${key}" content="${value}"`), path);
      }
      assert.equal(html.match(/<h1\b/g)?.length, 1, path);
      assert.match(html, /<main\b[^>]*id="main"/, path);
      assert.match(html, /class="mock-bar"/, path);
      assert.doesNotMatch(html, /(?:src|href)="(?:https?:|\/\/)|app\.html\?/, path);
      for (const asset of ['tokens.css', 'ui.css', 'mock.css', 'mock.js']) assert.ok(html.includes('../../assets/' + asset), path);
      for (const sibling of states) assert.ok(html.includes(`href="${sibling}.html"`), path);
      if (kind === 'dialog') {
        assert.match(html, /inert aria-hidden="true"/, path);
        assert.match(html, /role="dialog" aria-modal="true"/, path);
        assert.match(html, /autofocus/, path);
      }
      if (kind === 'notification') assert.match(html, /role="(?:status|alert)" aria-live=/, path);
    }
  }
});
