// Rules that hold for the whole repository. It is public: nothing private may be committed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validate } from '@readme/openapi-parser';
import { load } from 'js-yaml';

const root = fileURLToPath(new URL('..', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
// Tracked and new files, so that a problem shows before the commit.
const files = git('ls-files', '-z', '--cached', '--others', '--exclude-standard')
  .split('\0')
  .filter((file) => file && existsSync(path.join(root, file)));
const text = files
  .filter((file) => !/(^|\/)package-lock\.json$|\.(png|jpe?g|gif|webp|ico|woff2?|zip|pdf|webm|mp4)$/i.test(file))
  .map((file) => [file, readFileSync(path.join(root, file), 'utf8')]);

const findings = (pattern, allowed = () => false) =>
  text.flatMap(([file, content]) =>
    [...content.matchAll(pattern)].filter((match) => !allowed(match)).map((match) => `${file}: ${match[0].slice(0, 12)}…`));

test('no private keys or tokens', () => {
  const secret = /-----BEGIN [A-Z ]*PRIVATE KEY-----|tmail_[A-Za-z0-9_-]{43}|gh[pousr]_[A-Za-z0-9]{36}|tutti_[A-Za-z0-9_-]{43}/g;
  assert.deepEqual(findings(secret), []);
});

test('no key or certificate files', () => {
  assert.deepEqual(files.filter((file) => /\.(pfx|p12|key|pem|crt|cer|eml|mbox|db)$/i.test(file)), []);
});

test('only example email addresses', () => {
  const allowed = /@(home\.arpa|([\w-]+\.)?example(\.(com|org|net))?|users\.noreply\.github\.com)$|^noreply@anthropic\.com$/i;
  assert.deepEqual(findings(/[\w.+-]+@[\w-]+(\.[\w-]+)*\.[a-z]{2,}\b/gi, (m) => allowed.test(m[0])), []);
});

test('only example IP addresses', () => {
  // Loopback, unspecified, documentation ranges, the usual example hosts, and ranges written as CIDR.
  const example = /^(127\.|0\.0\.0\.0$|192\.0\.2\.|198\.51\.100\.|203\.0\.113\.|10\.0\.0\.|192\.168\.1\.|172\.16\.0\.|169\.254\.1\.)/;
  const address = /(?<![\d.])(\d{1,3}\.){3}\d{1,3}(?![\d.])(\/\d{1,2})?/g;
  assert.deepEqual(findings(address, (m) => !!m[2] || example.test(m[0])), []);
});

test('each Angular component keeps its template and styles in files', () => {
  const components = text.filter(([file, content]) => /^web\/(src|projects\/[\w-]+\/(src|gallery))\//.test(file) && file.endsWith('.ts') && content.includes('@Component('));
  for (const [file, content] of components) {
    assert.ok(!/^\s*(template|styles)\s*:/m.test(content), `${file} has an inline template or styles`);
    const base = file.replace(/\.ts$/, '');
    for (const extension of ['.html', '.scss']) assert.ok(files.includes(base + extension), `${base}${extension} is missing`);
  }
});

const app = text.filter(([file]) => /^web\/(src|public|projects\/[\w-]+\/(src|gallery))\//.test(file));

test('the web app loads nothing from another origin', () => {
  const remote = /(?:https?:)?\/\/(?!www\.w3\.org)[a-z0-9-]+(\.[a-z0-9-]+)+/gi;
  assert.deepEqual(app.flatMap(([file, content]) => (content.match(remote) ?? []).map((url) => `${file}: ${url}`)), []);
});

test('the product does not use another mail service name (TM-044)', () => {
  assert.deepEqual(app.filter(([, content]) => /gmail|google/i.test(content)).map(([file]) => file), []);
});

test('the API contract is valid OpenAPI', async () => {
  const result = await validate(path.join(root, 'docs/api/openapi.yaml'));
  assert.ok(result.valid, JSON.stringify(result.errors, null, 2));
  // An unquoted comma in `{ description: a, b }` silently makes a second key without a value.
  const empty = [];
  const walk = (node, at) => {
    for (const [key, value] of Object.entries(node)) {
      if (value === null) empty.push(`${at}/${key}`);
      else if (typeof value === 'object') walk(value, `${at}/${key}`);
    }
  };
  walk(load(readFileSync(path.join(root, 'docs/api/openapi.yaml'), 'utf8')), '');
  assert.deepEqual(empty, []);
});

test('requirement numbers are unique', () => {
  const numbers = readFileSync(path.join(root, 'docs/requirements.md'), 'utf8').match(/^### TM-\d+/gm);
  assert.equal(new Set(numbers).size, numbers.length);
});

test('example workflows are Tutti workflow files that ask for the mail tools', () => {
  const examples = text.filter(([file]) => file.startsWith('examples/') && file.endsWith('.workflow.json'));
  assert.ok(examples.length > 0);
  for (const [file, content] of examples) {
    const { format, version, definition } = JSON.parse(content);
    assert.deepEqual([format, version], ['tutti.workflow', 1], file);
    assert.ok(definition.cards.every((card) => card.access.toolServers.length > 0), file);
  }
});
