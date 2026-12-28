// scripts/check-alignment.mjs keeps docs/alignment.md honest. Each test breaks one thing in a small copy.
// Traces to: L2-038
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkAlignment } from '../scripts/check-alignment.mjs';

const osId = 'h83FwYtwtsUHC4iUCHbEZN';
const frame = 'gm1vBfq5c56WB3DR3ZN8gj';
const matrix = `# Alignment
## Magic Patterns frames
| Frame | Kind | ID |
| --- | --- | --- |
| Inbox | screen | \`${frame}\` |
## Screens
| Screen | L2 | Detailed design | Magic Patterns frame | Mock | Open items |
| --- | --- | --- | --- | --- | --- |
| \`inbox\` Inbox | [L2-001](specs/L2.md#l2-001-first) | [Browse](detailed-designs/mailbox/browse/README.md) | \`${frame}\` | [mock](mocks/pages/inbox/default.html) | — |
| \`about\` About | [L2-002](specs/L2.md#l2-002-second) | — | — | [mock](mocks/pages/about/default.html) | O-1 |
## Detailed designs
| Design | L2 | Magic Patterns frame | Mock | Open items |
| --- | --- | --- | --- | --- |
| [Browse](detailed-designs/mailbox/browse/README.md) | [L2-001](specs/L2.md#l2-001-first) | \`${frame}\` | [mock](mocks/pages/inbox/default.html) | — |
## Requirements without a detailed design
| L2 | Reason |
| --- | --- |
| [L2-002](specs/L2.md#l2-002-second) | Not written yet. |
## Open items
- **O-1** No frame.
`;
const good = {
  'docs/specs/L1.md': '# L1\n## L1-001: Root\n',
  'docs/specs/L2.md': '# L2\n## L2-001: First\n**Traces to:** L1-001\n## L2-002: Second\nRelated: TM-001\n',
  'docs/requirements.md': '# R\n### TM-001 One (P)\n',
  'docs/design/README.md': `# D\nhttps://www.magicpatterns.com/os/${osId} \`${frame}\`\n`,
  'docs/mocks/manifest.json': JSON.stringify({ screens: [
    { id: 'inbox', kind: 'page', requirements: ['L2-001', 'TM-001'] },
    { id: 'about', kind: 'page', requirements: ['L2-002', 'TM-001'] },
  ] }),
  'docs/mocks/pages/inbox/default.html': '<h1>Inbox</h1>',
  'docs/mocks/pages/about/default.html': '<h1>About</h1>',
  'docs/detailed-designs/mailbox/browse/README.md':
    '# Browse\n## Requirements\n| L2 ID | Requirement |\n| --- | --- |\n| `L2-001` | First |\n## Diagrams\n',
  'docs/alignment.md': matrix,
};

function run(changes = {}) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'alignment-'));
  try {
    for (const [file, content] of Object.entries({ ...good, ...changes })) {
      if (content === null) continue;
      mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      writeFileSync(path.join(root, file), content);
    }
    return checkAlignment(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
const edit = (from, to) => ({ 'docs/alignment.md': matrix.replace(from, to) });
const fails = (changes, pattern) => assert.match(run(changes).errors.join('\n'), pattern);

test('a consistent set passes and reports its known gaps without failing', () => {
  const { errors, gaps } = run();
  assert.deepEqual(errors, []);
  assert.match(gaps.join('\n'), /about.*no Magic Patterns frame/);
  assert.match(gaps.join('\n'), /L2-002.*no detailed design/);
});

test('an L2 requirement is covered by a detailed design or listed with a reason', () => {
  fails(edit('| Not written yet. |', '| |'), /L2-002/);
  fails(edit('| [L2-002](specs/L2.md#l2-002-second) | Not written yet. |\n', ''), /L2-002.*no detailed design/);
  fails(edit('| Not written yet. |', '| Not written yet. |\n| L2-001 | Stale. |'), /L2-001.*is covered/);
});

test('a mailbox list traces paging, bulk actions and layout', () => {
  const screens = [
    { id: 'inbox', kind: 'page', requirements: ['L2-001', 'L2-038'] },
    { id: 'about', kind: 'page', requirements: ['L2-002'] },
    { id: 'search', kind: 'page', requirements: ['L2-001'], states: ['default', 'selected'] },
  ];
  const { errors } = run({ 'docs/mocks/manifest.json': JSON.stringify({ screens }) });
  for (const id of ['L2-031', 'L2-034', 'L2-046']) {
    for (const screen of ['inbox', 'search']) assert.match(errors.join('\n'), new RegExp(`${screen}: a mailbox list must trace ${id}`));
  }
  assert.doesNotMatch(errors.join('\n'), /about: a mailbox list/);
});

test('the shared sign-in limit is traced where it applies, and shown where a password is typed', () => {
  const design = good['docs/detailed-designs/mailbox/browse/README.md']
    .replace('## Requirements', 'The check goes through `RateLimiter`.\n## Requirements');
  fails({ 'docs/detailed-designs/mailbox/browse/README.md': design }, /RateLimiter.*L2-013/);
  const screens = [
    { id: 'inbox', kind: 'page', requirements: ['L2-001', 'L2-013'], states: ['default'] },
    { id: 'about', kind: 'page', requirements: ['L2-002'] },
  ];
  fails({ 'docs/mocks/manifest.json': JSON.stringify({ screens }) }, /inbox: .*limited/);
});

test('a mock page that the manifest does not list is an orphan', () => {
  fails({ 'docs/mocks/pages/gone/default.html': '<h1>Gone</h1>' }, /pages\/gone\/default\.html.*not in the mock manifest/);
  fails({ 'docs/mocks/dialogs/inbox/default.html': '<h1>Inbox</h1>' }, /dialogs\/inbox.*not in the mock manifest/);
});

test('a composer notice sits under the message', () => {
  const screens = [
    { id: 'inbox', kind: 'page', requirements: ['L2-001'] },
    { id: 'about', kind: 'page', requirements: ['L2-002'] },
    { id: 'compose', kind: 'dialog', requirements: [] },
  ];
  const message = '<textarea class="composer__body"></textarea>';
  const notice = '<div class="banner banner--danger"></div>';
  const page = (html) => ({
    'docs/mocks/manifest.json': JSON.stringify({ screens }),
    'docs/mocks/dialogs/compose/default.html': html,
  });
  fails(page(notice + message), /compose\/default\.html: a composer notice belongs under the message/);
  assert.doesNotMatch(run(page(message + notice)).errors.join('\n'), /composer notice/);
});

test('every link and requirement ID resolves', () => {
  fails(edit('pages/about/default.html', 'pages/gone/default.html'), /gone/);
  fails(edit('#l2-002-second', '#l2-002-gone'), /l2-002-gone/);
  fails(edit('No frame.', 'No frame for TM-999.'), /TM-999/);
  fails({ 'docs/design/README.md': good['docs/design/README.md'] + '[x](missing.md)\n' }, /missing\.md/);
});

test('every manifest screen and every detailed design has one row, with its requirements', () => {
  fails(edit(/\| `about`.*\n/, ''), /about.*no row/);
  fails(edit('`about` About', '`ghost` Ghost'), /ghost/);
  fails(edit('[L2-002](specs/L2.md#l2-002-second) | — |', '— | — |'), /about.*L2-002/);
  fails(edit(/\| \[Browse\]\(detailed-designs\/mailbox\/browse\/README\.md\) \| \[L2-001.*\n/, ''), /browse.*no row/);
});

test('every row has a known Magic Patterns frame or an open item', () => {
  fails(edit('| O-1 |', '| — |'), /about.*neither/);
  fails(edit('| O-1 |', '| O-9 |'), /O-9/);
  fails(edit(`| \`${frame}\` | [mock]`, '| `aaaaaaaaaaaaaaaaaaaaaa` | [mock]'), /unknown frame/);
});

test('a row with no open item lists exactly the states of its mock', () => {
  const manifest = JSON.stringify({ screens: [
    { id: 'inbox', kind: 'page', states: ['default', 'error'], requirements: ['L2-001', 'TM-001'] },
    { id: 'about', kind: 'page', requirements: ['L2-002', 'TM-001'] },
  ] });
  const row = (states) => ({ 'docs/mocks/manifest.json': manifest, ...edit(`\`${frame}\` | [mock]`, `\`${frame}\` ${states} | [mock]`) });
  assert.deepEqual(run(row('`state=default,error`')).errors, []);
  fails(row('`state=default`'), /inbox.*missing state error/);
  fails(row('`state=default,error,done`'), /inbox.*state done is not in the mock/);
  fails(row(''), /inbox.*missing state/);
});

test('the design guide records the project link and every frame ID', () => {
  fails({ 'docs/design/README.md': '# D\n' }, /design\/README\.md/);
});

test('a class in a diagram is closed before the next begins', () => {
  const file = 'docs/detailed-designs/mailbox/browse/diagrams/class-structure';
  const source = (first) => `@startuml\nclass "A" as a {\n+x: Task<T>\n${first}class "B" as b {\n}\n@enduml\n`;
  assert.deepEqual(run({ [`${file}.puml`]: source('}\n'), [`${file}.png`]: 'png' }).errors, []);
  fails({ [`${file}.puml`]: source(''), [`${file}.png`]: 'png' }, /class-structure\.puml: class "B" begins inside another class/);
});

test('a method a sequence diagram calls is in the class diagram', () => {
  const dir = 'docs/detailed-designs/mailbox/browse/diagrams';
  const files = (method) => ({
    [`${dir}/class-structure.puml`]: `@startuml\nclass "A" as a {\n  +${method}(): Task\n}\n@enduml\n`,
    [`${dir}/class-structure.png`]: 'png',
    [`${dir}/sequence-x.puml`]: '@startuml\nb -> a : AttemptAsync [L2-001]\n@enduml\n',
    [`${dir}/sequence-x.png`]: 'png',
  });
  assert.deepEqual(run(files('AttemptAsync')).errors, []);
  fails(files('Failed'), /sequence-x\.puml: AttemptAsync is not in the class diagram/);
});

test('each diagram has its source and its picture', () => {
  fails({ 'docs/detailed-designs/mailbox/browse/diagrams/a.puml': '@startuml\n@enduml\n' }, /a\.png/);
});

test('this repository is aligned apart from its recorded gaps', () => {
  assert.deepEqual(checkAlignment(fileURLToPath(new URL('..', import.meta.url))).errors, []);
});

test('a design that a screen row links lists that screen’s mock', () => {
  fails(edit(/^(\| \[Browse\].*)\[mock\]\(mocks\/pages\/inbox\/default\.html\)/m, '$1—'), /inbox: .*browse.* does not list its mock/);
});

test('a screen row links every design that lists its mock', () => {
  fails(edit(/^(\| `inbox` Inbox .*)\[Browse\]\(detailed-designs\/mailbox\/browse\/README\.md\)/m, '$1—'), /inbox: the row does not link .*browse/);
});

test('a notification row may list the states of its mock under the frame argument toast=', () => {
  const manifest = JSON.stringify({ screens: [
    { id: 'inbox', kind: 'page', states: ['default'], requirements: ['L2-001', 'TM-001'] },
    { id: 'about', kind: 'page', requirements: ['L2-002', 'TM-001'] },
  ] });
  const row = (states) => ({ 'docs/mocks/manifest.json': manifest, ...edit(`\`${frame}\` | [mock]`, `\`${frame}\` ${states} | [mock]`) });
  assert.deepEqual(run(row('`toast=default`')).errors, []);
  fails(row('`toast=default,done`'), /inbox.*state done is not in the mock/);
});

test('a label picker row lists its states under labels=, and a one-state screen may name its host argument', () => {
  const rows = (states) => (value) => {
    const manifest = JSON.stringify({ screens: [
      { id: 'inbox', kind: 'page', states, requirements: ['L2-001', 'TM-001'] },
      { id: 'about', kind: 'page', requirements: ['L2-002', 'TM-001'] },
    ] });
    return { 'docs/mocks/manifest.json': manifest, ...edit(`\`${frame}\` | [mock]`, `\`${frame}\` ${value} | [mock]`) };
  };
  const picker = rows(['default', 'failed']);
  assert.deepEqual(run(picker('`labels=default,failed`')).errors, []);
  fails(picker('`labels=default`'), /inbox.*missing state failed/);
  assert.deepEqual(run(rows(['default'])('`state=drawer`')).errors, []);
});

test('a password dialog row lists its states under password=', () => {
  const manifest = JSON.stringify({ screens: [
    { id: 'inbox', kind: 'page', states: ['default', 'wrong-password'], requirements: ['L2-001', 'TM-001'] },
    { id: 'about', kind: 'page', requirements: ['L2-002', 'TM-001'] },
  ] });
  const row = (states) => ({ 'docs/mocks/manifest.json': manifest, ...edit(`\`${frame}\` | [mock]`, `\`${frame}\` ${states} | [mock]`) });
  assert.deepEqual(run(row('`password=default,wrong-password`')).errors, []);
  fails(row('`password=default`'), /inbox.*missing state wrong-password/);
});

test('banner and permission rows list their states under banner= and permission=', () => {
  for (const argument of ['banner', 'permission']) {
    const manifest = JSON.stringify({ screens: [
      { id: 'inbox', kind: 'page', states: ['default', 'danger'], requirements: ['L2-001', 'TM-001'] },
      { id: 'about', kind: 'page', requirements: ['L2-002', 'TM-001'] },
    ] });
    const row = (states) => ({ 'docs/mocks/manifest.json': manifest, ...edit(`\`${frame}\` | [mock]`, `\`${frame}\` ${states} | [mock]`) });
    assert.deepEqual(run(row(`\`${argument}=default,danger\``)).errors, []);
    fails(row(`\`${argument}=default\``), /inbox.*missing state danger/);
  }
});

test('account dialog rows list their states under the People arguments, and an unbuilt exploration names none', () => {
  const screens = [
    { id: 'inbox', kind: 'page', requirements: ['L2-001'], states: ['default', 'busy'] },
    { id: 'about', kind: 'page', requirements: ['L2-002'] },
  ];
  const manifest = { 'docs/mocks/manifest.json': JSON.stringify({ screens }), 'docs/mocks/pages/inbox/busy.html': '<h1>Busy</h1>' };
  const row = (cell, name = '`inbox` Inbox') => ({
    ...manifest,
    'docs/alignment.md': matrix.replace('`inbox` Inbox', name).replace(`| \`${frame}\` | [mock]`, `| \`${frame}\` ${cell} | [mock]`),
  });
  for (const argument of ['manage', 'add', 'rename', 'reset', 'remove']) {
    assert.deepEqual(run(row(`\`${argument}=default,busy\``)).errors, []);
    fails(row(`\`${argument}=default\``), /inbox: missing state busy/);
  }
  fails(row('no confirmation dialog'), /inbox: missing state busy/);
  assert.deepEqual(run(row('no confirmation dialog', '`inbox` Inbox (exploration)')).errors, []);
});

test('the mock shortcut sheet lists the same keys as the app', () => {
  const app = "export const KEY_SHEET = [\n  ['Move', [['Open', ['↵']], ['Go to all mail', ['G', 'A']]]],\n];\n";
  const mock = (entries) => `const KEYS = [['Move', [${entries}]]];\n`;
  const sheets = (entries) => ({ 'web/src/app/core/commands.ts': app, 'docs/mocks/templates/dialogs.mjs': mock(entries) });
  assert.deepEqual(run(sheets("['Open', ['↵']], ['Go to all mail', ['G', 'A']]")).errors, []);
  fails(sheets("['Open', ['↵']]"), /missing Go to all mail/);
});

test('a list with nothing loaded cannot select all', () => {
  const page = (attribute) => ({ 'docs/mocks/pages/inbox/empty.html': `<button type="button" aria-label="Select all" ${attribute}></button>` });
  fails(page(''), /Select all is enabled/);
  assert.doesNotMatch(run(page('disabled')).errors.join('\n'), /Select all/);
});

test('an empty list gives up the reading pane', () => {
  const page = (classes) => ({ 'docs/mocks/pages/inbox/empty.html': `<div class="${classes}"><div class="list__scroll"></div></div>` });
  fails(page('app '), /keeps the reading pane/);
  assert.doesNotMatch(run(page('app app--solo')).errors.join('\n'), /reading pane/);
});

test('the preference classes name every setting of the contract', () => {
  const contract = 'components:\n  schemas:\n    Settings:\n      type: object\n      properties:\n        theme: { type: string }\n        density: { type: string }\n    Other:\n      type: object\n';
  const diagram = (members) => ({
    'docs/api/openapi.yaml': contract,
    'docs/detailed-designs/accounts/change-preferences/diagrams/class-structure.puml': `class "Settings" as s {\n${members}\n}\n`,
    'docs/detailed-designs/accounts/change-preferences/diagrams/class-structure.png': '',
  });
  fails(diagram('  +Theme: string'), /Settings is missing density/);
  assert.doesNotMatch(run(diagram('  +Theme: string\n  +Density: string')).errors.join('\n'), /is missing/);
});

test('a design draws the Angular classes its Implementation line links', () => {
  const design = (diagram) => ({
    'docs/detailed-designs/mailbox/browse/README.md': good['docs/detailed-designs/mailbox/browse/README.md']
      + '\n**Implementation** · [view.ts](../../../../web/src/app/view.ts)\n',
    'web/src/app/view.ts': 'export class MailView {}\n',
    'docs/detailed-designs/mailbox/browse/diagrams/class-structure.puml': diagram,
    'docs/detailed-designs/mailbox/browse/diagrams/class-structure.png': '',
  });
  fails(design('class "Other" as o\n'), /no diagram draws MailView/);
  assert.doesNotMatch(run(design('class "MailView" as v\n')).errors.join('\n'), /no diagram draws/);
});

test('every operation reserved for the owner is drawn in a sequence diagram', () => {
  const contract = 'paths:\n  /api/v1/accounts/{id}:\n    delete:\n      tags: [accounts]\n      x-owner: true\n';
  const drawn = (message) => ({
    'docs/api/openapi.yaml': contract,
    'docs/detailed-designs/mailbox/browse/diagrams/sequence-remove.puml': `f -> a : ${message}\n`,
    'docs/detailed-designs/mailbox/browse/diagrams/sequence-remove.png': '',
  });
  fails(drawn('PATCH account'), /no sequence diagram draws the owner operation DELETE \/api\/v1\/accounts\/\{id\}/);
  assert.doesNotMatch(run(drawn('DELETE /api/v1/accounts/{id}')).errors.join('\n'), /owner operation/);
});

test('every operation on app tokens is drawn in a sequence diagram', () => {
  const contract = 'paths:\n  /api/v1/tokens:\n    get:\n      tags: [tokens]\n';
  const drawn = (message) => ({
    'docs/api/openapi.yaml': contract,
    'docs/detailed-designs/mailbox/browse/diagrams/sequence-remove.puml': `f -> a : ${message}\n`,
    'docs/detailed-designs/mailbox/browse/diagrams/sequence-remove.png': '',
  });
  fails(drawn('POST /api/v1/token'), /no sequence diagram draws the token operation GET \/api\/v1\/tokens/);
  assert.doesNotMatch(run(drawn('GET /api/v1/tokens')).errors.join('\n'), /token operation/);
});

test('the sign-in and setup mocks keep the lengths the app keeps', () => {
  const form = (length) => ({
    'web/src/app/sign-in/sign-in.html': '<div appField="Address" [(value)]="a" [maxlength]="320"></div>\n',
    'docs/mocks/pages/signin/default.html': `<input id="address" type="text" value="" ${length}>`,
  });
  fails(form(''), /Address takes at most 320 characters/);
  assert.doesNotMatch(run(form('maxlength="320"')).errors.join('\n'), /takes at most/);
});

test('the profile and change-password mocks keep the lengths the app and contract keep', () => {
  const profile = (nameMax, sigMax) => ({
    'web/src/app/settings-profile/settings-profile.html':
      '<div appField="Display name" [(value)]="name" [maxlength]="100"></div>\n<textarea #box aria-label="Signature" rows="3" maxlength="4000"></textarea>\n',
    'docs/mocks/pages/profile/default.html':
      `<input id="display-name" type="text" ${nameMax}><textarea aria-label="Signature" ${sigMax}></textarea>`,
  });
  fails(profile('', 'maxlength="4000"'), /Display name takes at most 100 characters/);
  fails(profile('maxlength="100"', ''), /Signature takes at most 4000 characters/);
  assert.doesNotMatch(run(profile('maxlength="100"', 'maxlength="4000"')).errors.join('\n'), /takes at most/);

  const password = (currentMax, nextMax) => ({
    'docs/api/openapi.yaml': 'components:\n  schemas:\n    NewPassword: { type: string, minLength: 10, maxLength: 256 }\n',
    'docs/mocks/dialogs/change-password/default.html':
      `<input autofocus id="current-password" type="password" ${currentMax}><input id="new-password" type="password" ${nextMax}>`,
  });
  for (const dialog of ['add-person', 'reset-password']) {
    fails({ ...password('maxlength="256"', 'maxlength="256"'),
      [`docs/mocks/dialogs/${dialog}/default.html`]: '<input id="password" type="password">',
    }, /password takes at most 256 characters/);
  }
  fails(password('', 'maxlength="256"'), /current-password takes at most 256 characters/);
  fails(password('maxlength="256"', ''), /new-password takes at most 256 characters/);
  assert.doesNotMatch(run(password('maxlength="256"', 'maxlength="256"')).errors.join('\n'), /takes at most/);
});

test('the account and session classes name every field of the contract', () => {
  const contract = 'components:\n  schemas:\n    SessionInfo:\n      type: object\n      properties:\n        id: { type: string }\n        userAgent: { type: string }\n        createdAt: { type: string }\n    Account:\n      type: object\n      properties:\n        id: { type: string }\n        settings: { type: object }\n';
  const sessionDiagram = (members) => ({
    'docs/api/openapi.yaml': contract,
    'docs/detailed-designs/accounts/end-sessions/diagrams/class-structure.puml': `class "SessionInfo" as s {\n${members}\n}\n`,
    'docs/detailed-designs/accounts/end-sessions/diagrams/class-structure.png': '',
  });
  fails(sessionDiagram('  +Id: string'), /SessionInfo is missing userAgent/);
  assert.doesNotMatch(run(sessionDiagram('  +Id: string\n  +UserAgent: string?\n  +CreatedAt: DateTimeOffset')).errors.join('\n'), /is missing/);

  const accountDiagram = (members) => ({
    'docs/api/openapi.yaml': contract,
    'docs/detailed-designs/accounts/change-preferences/diagrams/class-structure.puml': `class "Account" as a {\n${members}\n}\n`,
    'docs/detailed-designs/accounts/change-preferences/diagrams/class-structure.png': '',
  });
  fails(accountDiagram('  +Id: string'), /Account is missing settings/);
  assert.doesNotMatch(run(accountDiagram('  +Id: string\n  +Settings: Settings')).errors.join('\n'), /is missing/);
});

test('notification switches, Undo toast markers and contract event types stay aligned', () => {
  const unsupported = (attrs) => ({ 'docs/mocks/pages/notifications/unsupported.html': `<button type="button" role="switch" ${attrs}></button>` });
  const unsupportedManifest = {
    'docs/mocks/manifest.json': JSON.stringify({ screens: [
      { id: 'inbox', kind: 'page', requirements: ['L2-001'] },
      { id: 'about', kind: 'page', requirements: ['L2-002'] },
      { id: 'notifications', kind: 'page', requirements: ['L2-001'], states: ['unsupported', 'blocked'] },
      { id: 'mail-toast', kind: 'notification', requirements: ['L2-001'], states: ['info'] },
    ] }),
  };
  fails({ ...unsupportedManifest, ...unsupported('aria-checked="false"') }, /unsupported notification switch must be off and disabled/);
  assert.doesNotMatch(run({ ...unsupportedManifest, ...unsupported('aria-checked="false" disabled') }).errors.join('\n'), /unsupported notification switch/);

  fails({ ...unsupportedManifest, 'docs/mocks/pages/notifications/blocked.html': '<button type="button" role="switch" aria-checked="false"></button>' }, /notification switch must stay off/);
  assert.doesNotMatch(run({ ...unsupportedManifest, 'docs/mocks/pages/notifications/blocked.html': '<button type="button" role="switch" aria-checked="false" data-stays-off></button>' }).errors.join('\n'), /notification switch must stay off/);

  fails({ ...unsupportedManifest, 'docs/mocks/notifications/mail-toast/info.html': '<a class="toast__action" href="x" data-undo>View</a><template></template>' }, /must not carry data-undo/);
  fails({ ...unsupportedManifest, 'docs/mocks/notifications/mail-toast/info.html': '<a class="toast__action" href="x">Undo<kbd>Z</kbd></a><template></template>' }, /is missing data-undo/);

  const eventsContract = 'components:\n  schemas:\n    Event:\n      type: object\n      properties:\n        type:\n          type: string\n          enum: [message.created, resync]\n';
  fails({
    'docs/api/openapi.yaml': eventsContract,
    'docs/detailed-designs/mailbox/follow-changes/README.md': '# Follow\nOnly `message.created`.\n## Requirements\n| L2 ID | Requirement |\n| --- | --- |\n| `L2-001` | First |\n',
  }, /missing event type resync/);
});

test('TM-015: the People audit class includes the remote address', () => {
  const base = 'docs/detailed-designs/accounts/manage-members/diagrams/class-structure';
  fails({
    'docs/api/openapi.yaml': '    AuditEntry:\n      properties:\n        remoteAddress: { type: string }\n',
    [base + '.puml']: 'class "AuditEntry" as audit {\n  +Action: string\n}',
    [base + '.png']: '',
  }, /AuditEntry is missing remoteAddress/);
});

test('TM-014: only successful creation shows a token example', () => {
  const secret = '<pre class="code code--secret">example</pre>';
  fails({ 'docs/mocks/pages/apps/default.html': secret }, /token example outside/);
  fails({ 'docs/mocks/dialogs/new-token/success.html': '<p>Created</p>' }, /missing token example/);
  assert.doesNotMatch(run({ 'docs/mocks/dialogs/new-token/success.html': secret }).errors.join('\n'), /token example/);
});

test('TM-014: a sequence that checks app scopes traces L2-015 in its design', () => {
  fails({
    'docs/detailed-designs/mailbox/browse/diagrams/sequence-send.puml': 'a --> b : 403 forbidden [L2-015]',
  }, /checks app scopes but omits L2-015/);
});

test('TM-041 L2-049: both palette states offer the same keyboard destinations after editing', () => {
  const file = 'docs/mocks/dialogs/palette/no-results.html';
  fails({ [file]: '<input autofocus><p>No matching commands</p>' }, /palette.*shortcuts/);
});

test('TM-031 L2-050: install registers the production worker, not its build input', () => {
  const file = 'docs/detailed-designs/web/install-the-app/diagrams/sequence-install-a-production-build.puml';
  fails({ 'web/src/app/app.config.ts': "provideServiceWorker('ngsw-worker.js')", [file]: 'Register ngsw-config.json worker' }, /register ngsw-worker.js/);
});

test('TM-050 L2-057: tool sequences show the label and submission operations', () => {
  const file = 'docs/detailed-designs/service/use-mail-tools/diagrams/sequence-send-or-change-mail-with-a-tool.puml';
  fails({ [file]: 'POST /api/v1/send' }, /GET \/api\/v1\/submissions/);
});

test('L2-003, L2-046, L2-054: connection help keeps one loading card and identifies the selected method and certificate', () => {
  const manifest = JSON.parse(good['docs/mocks/manifest.json']);
  manifest.screens.push({id:'connect', kind:'page', requirements:['L2-002'], states:['default','loading']});
  const fixture = {
    ...edit('## Detailed designs', '| `connect` Connection help | L2-002 | — | — | [mock](mocks/pages/connect/default.html) | O-1 |\n## Detailed designs'),
    'docs/mocks/manifest.json': JSON.stringify(manifest),
    'docs/mocks/pages/connect/loading.html': '<section class="card"><span class="bone bone--title"></span>' + '<span class="bone"></span>'.repeat(6) + '</section>',
    'docs/mocks/pages/connect/default.html': '<a role="tab" id="tab-default" aria-selected="true">Program</a><div aria-labelledby="tab-default"><a class="link" href="../../dialogs/new-token/default.html">New token</a></div>Download certificate and check SHA-256 fingerprint',
  };
  assert.deepEqual(run(fixture).errors, []);
  const broken = run({...fixture, 'docs/mocks/pages/connect/loading.html':'', 'docs/mocks/pages/connect/default.html':'<h1>Connect</h1>'});
  for (const issue of ['loading block', 'active connection method', 'fingerprint algorithm', 'New token inline'])
    assert.ok(broken.errors.some(error => error.includes(issue)), issue);
});
