#!/usr/bin/env node
// Checks what a script can check about docs/alignment.md, without the network.
// A mistake fails. A known gap (no Magic Patterns frame, no detailed design) is only reported.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const PROJECT = 'https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN';
const requirement = /\b(?:L1|L2|TM)-\d{3}\b/g;
const l2 = /\bL2-\d{3}\b/g;
const frameId = /`([A-Za-z0-9]{22})`/g;

export function checkAlignment(root) {
  const errors = [];
  const gaps = [];
  const at = (file) => path.join(root, file);
  const read = (file) => (existsSync(at(file)) ? readFileSync(at(file), 'utf8').replaceAll('\r\n', '\n') : '');
  const list = (dir) =>
    existsSync(at(dir))
      ? readdirSync(at(dir), { recursive: true }).map((name) => `${dir}/${name.replaceAll('\\', '/')}`)
      : [];
  const ids = (text, pattern) => [...new Set(text.match(pattern) ?? [])].sort();

  const matrix = read('docs/alignment.md');
  if (!matrix) return { errors: ['docs/alignment.md is missing'], gaps };
  const designFiles = list('docs/detailed-designs');
  const documents = [
    'docs/alignment.md',
    'docs/requirements.md',
    'docs/specs/L1.md',
    'docs/specs/L2.md',
    'docs/design/README.md',
    'docs/mocks/README.md',
    ...designFiles.filter((file) => file.endsWith('.md')),
  ];

  // Every requirement ID resolves.
  const headings = (file, pattern) => [...read(file).matchAll(pattern)].map((match) => match[1]);
  const defined = new Set([
    ...headings('docs/specs/L1.md', /^## (L1-\d{3})\b/gm),
    ...headings('docs/specs/L2.md', /^## (L2-\d{3})\b/gm),
    ...headings('docs/requirements.md', /^### (TM-\d{3})\b/gm),
  ]);
  for (const file of [...documents, 'docs/api/openapi.yaml', 'docs/mocks/manifest.json']) {
    for (const id of ids(read(file), requirement)) if (!defined.has(id)) errors.push(`${file}: ${id} is not a requirement`);
  }

  // Every relative link resolves, anchors included.
  const anchors = new Map();
  const anchorsOf = (file) => {
    if (!anchors.has(file)) {
      const seen = new Map();
      const found = new Set();
      for (const [, title] of readFileSync(file, 'utf8').replace(/^```[\s\S]*?^```/gm, '').matchAll(/^#{1,6} +(.+?)\s*$/gm)) {
        const slug = title
          .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
          .toLowerCase()
          .replace(/[^\p{L}\p{N} _-]/gu, '')
          .replaceAll(' ', '-');
        const count = seen.get(slug) ?? 0;
        seen.set(slug, count + 1);
        found.add(count ? `${slug}-${count}` : slug);
      }
      anchors.set(file, found);
    }
    return anchors.get(file);
  };
  for (const file of documents) {
    const prose = read(file).replace(/^```[\s\S]*?^```/gm, '').replace(/`[^`\n]*`/g, '');
    for (const [, link] of prose.matchAll(/\]\(<?([^)\s>]+)>?(?:\s+"[^"]*")?\)/g)) {
      if (/^[a-z][a-z+.-]*:/i.test(link)) continue;
      const [target, anchor] = link.split('#');
      const full = target ? path.resolve(at(path.dirname(file)), decodeURIComponent(target.split('?')[0])) : at(file);
      if (!existsSync(full)) errors.push(`${file}: broken link ${link}`);
      else if (anchor && full.endsWith('.md') && statSync(full).isFile() && !anchorsOf(full).has(anchor)) {
        errors.push(`${file}: no heading for ${link}`);
      }
    }
  }

  // Each diagram has its source and its rendered picture.
  for (const file of designFiles.filter((name) => /\.(puml|png)$/.test(name))) {
    const other = file.endsWith('.puml') ? file.replace(/puml$/, 'png') : file.replace(/png$/, 'puml');
    if (!designFiles.includes(other)) errors.push(`${file}: ${path.basename(other)} is missing`);
  }

  // A class left open takes the next one in as text, and the picture still renders.
  for (const file of designFiles.filter((name) => name.endsWith('.puml'))) {
    let open = false;
    for (const line of read(file).split('\n')) {
      const start = line.match(/^\s*(?:abstract )?(?:class|interface|enum) +"?([^"\s{]+)"?[^{}]*(\{?)\s*$/);
      if (start && open) errors.push(`${file}: class "${start[1]}" begins inside another class`);
      if (start?.[2]) open = true;
      else if (/^\s*\}\s*$/.test(line)) open = false;
    }
  }

  // A method a sequence diagram calls is one the design's class diagram names.
  for (const file of designFiles.filter((name) => /\/(sequence[^/]*|startup)\.puml$/.test(name))) {
    const classes = designFiles
      .filter((name) => path.dirname(name) === path.dirname(file) && /\/class[^/]*\.puml$/.test(name))
      .map(read)
      .join('\n');
    for (const [, method] of read(file).matchAll(/->[^:\n]*:.*?\b([A-Z][A-Za-z]*Async)\b/g)) {
      if (!classes.includes(method)) errors.push(`${file}: ${method} is not in the class diagram`);
    }
  }

  // Check the registered worker, not Angular's build-time configuration (L2-050).
  const install = 'docs/detailed-designs/web/install-the-app/diagrams/sequence-install-a-production-build.puml';
  const worker = read('web/src/app/app.config.ts').match(/provideServiceWorker\(['"]([^'"]+)/)?.[1];
  if (worker && !read(install).includes(`Register ${worker}`)) errors.push(`${install}: register ${worker}`);

  // The tool flow itself must show these calls, even if another client also makes them (L2-057).
  const changes = 'docs/detailed-designs/service/use-mail-tools/diagrams/sequence-send-or-change-mail-with-a-tool.puml';
  if (existsSync(at(changes))) {
    const flow = read(changes);
    for (const operation of ['POST /api/v1/send', 'GET /api/v1/submissions/{id}', 'GET /api/v1/labels', 'POST /api/v1/labels', 'POST /api/v1/actions']) {
      if (!flow.includes(operation)) errors.push(`${changes}: missing ${operation}`);
    }
  }

  // Every operation the contract reserves for the owner, and every one on app tokens, is drawn with its verb and
  // path (L2-007, L2-009, L2-014).
  const sequences = designFiles.filter((name) => /\/sequence[^/]*\.puml$/.test(name)).map(read).join('\n');
  let route = '';
  let verb = '';
  for (const line of read('docs/api/openapi.yaml').split('\n')) {
    route = line.match(/^  (\/\S+):$/)?.[1] ?? route;
    verb = line.match(/^    (get|post|put|patch|delete):$/)?.[1] ?? verb;
    const kind = /^      x-owner: true$/.test(line) ? 'owner' : /^      tags: \[tokens\]$/.test(line) ? 'token' : '';
    if (kind && !sequences.includes(`${verb.toUpperCase()} ${route}`)) {
      errors.push(`docs/api/openapi.yaml: no sequence diagram draws the ${kind} operation ${verb.toUpperCase()} ${route}`);
    }
  }

  // The classes that hold accounts, sessions and preferences name every field of the contract.
  const openapi = read('docs/api/openapi.yaml');
  const schemaOf = (schema) => openapi.split(new RegExp(`^    ${schema}:$` , 'm'))[1]?.split(/^    \S/m)[0] ?? '';
  for (const [classes, schema, names] of [
    ['docs/detailed-designs/accounts/change-preferences/diagrams/class-structure.puml', 'Settings', ['Settings', 'SettingsUpdate']],
    ['docs/detailed-designs/accounts/change-preferences/diagrams/class-structure.puml', 'Account', ['Account']],
    ...['Account', 'AuditEntry', 'Address'].map((schema) =>
      ['docs/detailed-designs/accounts/manage-members/diagrams/class-structure.puml', schema, [schema]]),
    ['docs/detailed-designs/accounts/end-sessions/diagrams/class-structure.puml', 'SessionInfo', ['SessionInfo']],
  ]) {
    const block = schemaOf(schema);
    for (const name of names) {
      const body = read(classes).match(new RegExp(`^class "${name}"[^{\n]*\\{([^}]*)\\}`, 'm'))?.[1];
      if (body === undefined) continue;
      for (const [, field] of block.matchAll(/^        (\w+):/gm)) {
        const member = `+${field[0].toUpperCase()}${field.slice(1)}:`;
        if (!body.includes(member)) errors.push(`${classes}: ${name} is missing ${field}`);
      }
    }
  }

  // The tables of the matrix.
  const section = (text, title) => text.split(new RegExp(`^## ${title}$`, 'm'))[1]?.split(/^## /m)[0] ?? '';
  const table = (title) => {
    const lines = section(matrix, title).split('\n').filter((line) => line.startsWith('|'));
    if (lines.length < 2) {
      errors.push(`docs/alignment.md: no table under "${title}"`);
      return [];
    }
    const cells = (line) => line.slice(1, line.lastIndexOf('|')).split('|').map((cell) => cell.trim());
    const names = cells(lines[0]);
    return lines.slice(2).map((line) => Object.fromEntries(cells(line).map((cell, i) => [names[i], cell])));
  };
  const openItems = new Set([...section(matrix, 'Open items').matchAll(/^- \*\*(O-\d+)\*\*/gm)].map((match) => match[1]));
  for (const id of ids(matrix, /\bO-\d+\b/g)) if (!openItems.has(id)) errors.push(`docs/alignment.md: ${id} is not an open item`);

  const frames = new Set([...section(matrix, 'Magic Patterns frames').matchAll(frameId)].map((match) => match[1]));
  const guide = read('docs/design/README.md');
  if (!guide.includes(PROJECT)) errors.push('docs/design/README.md: the Magic Patterns project link is missing');
  for (const id of frames) if (!guide.includes(id)) errors.push(`docs/design/README.md: frame ${id} is missing`);

  const checkRow = (row, name) => {
    const used = [...(row['Magic Patterns frame'] ?? '').matchAll(frameId)].map((match) => match[1]);
    for (const id of used) if (!frames.has(id)) errors.push(`${name}: unknown frame ${id}`);
    if (!used.length) {
      const items = (row['Open items'] ?? '').match(/O-\d+/g);
      if (!items) errors.push(`${name}: neither a Magic Patterns frame nor an open item`);
      else gaps.push(`${name}: no Magic Patterns frame (${items.join(', ')})`);
    }
  };
  const sameL2 = (row, expected, name) => {
    const actual = ids(row['L2 requirements'] ?? row.L2 ?? '', l2).join(' ');
    const wanted = [...expected].sort().join(' ');
    if (actual !== wanted) errors.push(`${name}: the row lists ${actual || 'no L2'} and should list ${wanted || 'none'}`);
  };

  // One row per manifest screen.
  const manifest = JSON.parse(read('docs/mocks/manifest.json') || '{"screens":[]}');
  const rows = new Map();
  for (const row of table('Screens')) {
    const id = row.Screen?.match(/`([^`]+)`/)?.[1];
    if (rows.has(id)) errors.push(`${id}: more than one row`);
    rows.set(id, row);
  }
  for (const screen of manifest.screens) {
    const row = rows.get(screen.id);
    rows.delete(screen.id);
    if (!row) {
      errors.push(`${screen.id}: no row in docs/alignment.md`);
      continue;
    }
    checkRow(row, screen.id);
    sameL2(row, screen.requirements.filter((id) => id.startsWith('L2-')), screen.id);
    if (!row.Mock?.includes(`mocks/${screen.kind}s/${screen.id}/`)) errors.push(`${screen.id}: the row does not link its mock`);
    // A screen with nothing left open offers every state of its mock, under the same names.
    // A screen with only a default state may instead name the argument that opens it on its host frame.
    if (screen.states && !/O-\d+/.test(row['Open items'] ?? '')) {
      const offered = (row['Magic Patterns frame'] ?? '').match(/`(?:state|toast|labels|password|banner|permission|manage|add|rename|reset|remove|token|revoke|palette|shortcuts)=([^`]+)`/)?.[1].split(',') ?? [];
      if (screen.states.join() === 'default' && !offered.includes('default')) continue;
      // An exploration that Magic Patterns does not build names no state argument.
      if (row.Screen.includes('(exploration)') && !offered.length) continue;
      for (const state of screen.states.filter((name) => !offered.includes(name))) errors.push(`${screen.id}: missing state ${state}`);
      for (const state of offered.filter((name) => !screen.states.includes(name))) errors.push(`${screen.id}: state ${state} is not in the mock`);
    }
  }
  for (const id of rows.keys()) errors.push(`${id}: has a row but is not in the mock manifest`);

  // Every mailbox list pages (L2-031), takes bulk actions (L2-034) and adapts to the screen (L2-046).
  // A screen with selected rows is such a list, whether or not it says so.
  for (const screen of manifest.screens.filter((entry) => entry.requirements.includes('L2-038') || entry.states?.includes('selected'))) {
    for (const id of ['L2-031', 'L2-034', 'L2-046']) {
      if (!screen.requirements.includes(id)) errors.push(`${screen.id}: a mailbox list must trace ${id}`);
    }
  }

  // A screen limited like sign-in shows the block (L2-013).
  for (const screen of manifest.screens) {
    if (screen.requirements.includes('L2-013') && screen.states && !screen.states.includes('limited')) errors.push(`${screen.id}: traces L2-013 and has no limited state`);
  }

  // No mock page is left behind after its screen or state leaves the manifest.
  for (const file of list('docs/mocks').sort()) {
    const [, kind, id, state] = file.match(/^docs\/mocks\/(page|dialog|notification)s\/([^/]+)\/([^/]+)\.html$/) ?? [];
    if (!id) continue;
    // TM-014: only the one-time result may contain the sample secret.
    if (['apps', 'new-token', 'revoke'].includes(id)) {
      const result = id === 'new-token' && state === 'success';
      const shown = /\bcode--secret\b|tmail_/.test(read(file));
      if (shown !== result) errors.push(file + (shown ? ': token example outside creation result' : ': missing token example'));
    }
    const screen = manifest.screens.find((entry) => entry.id === id && entry.kind === kind);
    if (!screen || (screen.states && !screen.states.includes(state))) errors.push(`${file}: not in the mock manifest`);
  }

  // A list with nothing loaded has nothing to select (L2-038).
  for (const file of list('docs/mocks/pages').filter((name) => name.endsWith('.html')).sort()) {
    const page = read(file);
    if (page.includes('class="row__pick"')) continue;
    const select = page.match(/<button[^>]*aria-label="Select all"[^>]*>/)?.[0];
    if (select && !/\sdisabled\b/.test(select)) errors.push(`${file}: Select all is enabled with nothing to select`);
  }

  // With nothing in a list there is nothing to read, so the list has the room (L2-038).
  for (const file of list('docs/mocks/pages').filter((name) => /\/(empty|zero|no-results)\.html$/.test(name)).sort()) {
    const page = read(file);
    if (page.includes('class="list__scroll"') && !/class="app [^"]*\bapp--solo\b/.test(page)) errors.push(`${file}: an empty list keeps the reading pane`);
  }

  // The composer's notices sit by Send, under the message, as Magic Patterns draws them.
  for (const file of list('docs/mocks/dialogs/compose').filter((name) => name.endsWith('.html')).sort()) {
    const page = read(file);
    const body = page.indexOf('class="composer__body"');
    const banner = page.indexOf('class="banner ');
    if (body >= 0 && banner >= 0 && banner < body) errors.push(`${file}: a composer notice belongs under the message, by Send`);
  }

  // The mock's shortcut sheet lists what the app's sheet lists, key for key.
  const keys = (file, start) => [...(read(file).split(start)[1]?.split(/\]\]\];/)[0] ?? '').matchAll(/\['([^'\[\]]+)', \[('[^\]]*')\]\]/g)]
    .map(([, name, pressed]) => `${name} = ${pressed}`);
  const app = keys('web/src/app/core/commands.ts', 'const KEY_SHEET');
  const mock = keys('docs/mocks/templates/dialogs.mjs', 'const KEYS =');
  for (const key of app.filter((entry) => !mock.includes(entry))) errors.push(`mock shortcut sheet: missing ${key}`);
  for (const key of mock.filter((entry) => !app.includes(entry))) errors.push(`mock shortcut sheet: ${key} is not in the app`);

  // Even an empty search must recover without reopening the palette (L2-049).
  for (const file of list('docs/mocks/dialogs/palette').filter(name => name.endsWith('.html'))) {
    const page = read(file);
    const commands = page.match(/<template data-commands>([\s\S]*?)<\/template>/)?.[1] ?? '';
    for (const destination of ['shortcuts', 'inbox', 'starred', 'sent', 'drafts', 'archive']) {
      if (!commands.includes(`/${destination}/default.html"`)) errors.push(`${file}: missing palette destination ${destination}`);
    }
    if (!/<input autofocus[^>]*aria-label="Type a command or search"/.test(page)) errors.push(`${file}: focus the palette input`);
  }

  // First-run setup, Sign in and Connection help share the design's loading rhythm (L2-046).
  for (const [id, lines] of [['setup', 8], ['signin', 4], ['connect', 6]]) {
    if (!manifest.screens.some(screen => screen.id === id)) continue;
    const loading = read(`docs/mocks/pages/${id}/loading.html`);
    if ((loading.match(/class="bone"/g) ?? []).length !== lines ||
        (loading.match(/class="bone bone--title"/g) ?? []).length !== 1 ||
        (id === 'connect' && (loading.match(/<section class="card"/g) ?? []).length !== 1)) {
      errors.push(`${id}: expected one loading block with a title and ${lines} lines`);
    }
  }
  // The four tabs share the same certificate instructions (L2-003, L2-054).
  const connect = manifest.screens.find(screen => screen.id === 'connect');
  for (const state of connect?.states ?? []) {
    if (state === 'loading' || state === 'error') continue;
    const page = read(`docs/mocks/pages/connect/${state}.html`);
    const selected = [...page.matchAll(/<a role="tab" id="tab-([^"]+)" aria-selected="true"/g)];
    if (selected.length !== 1 || selected[0][1] !== state || !page.includes(`aria-labelledby="tab-${state}"`))
      errors.push(`connect/${state}: select and label the active connection method`);
    if (!page.includes('SHA-256 fingerprint') || !page.includes('Download certificate'))
      errors.push(`connect/${state}: identify the certificate and its fingerprint algorithm`);
    if (state !== 'install' && !page.includes('class="link" href="../../dialogs/new-token/default.html"'))
      errors.push(`connect/${state}: keep New token inline in the first step`);
  }

  // The first-run, sign-in, profile and change-password forms take no longer entries in the mocks than in the app (L2-005, L2-006, L2-008, L2-010).
  for (const [id, template] of [['setup', 'setup/setup.html'], ['signin', 'sign-in/sign-in.html'], ['profile', 'settings-profile/settings-profile.html']]) {
    const page = read(`docs/mocks/pages/${id}/default.html`);
    const source = read(`web/src/app/${template}`);
    for (const [, label, length] of source.matchAll(/<div appField="([^"]+)"[^\n]*?\[maxlength\]="(\d+)"/g)) {
      const input = page.match(new RegExp(`<input[^>]*\\bid="${label.toLowerCase().replace(/\W+/g, '-')}"[^>]*>`))?.[0];
      if (input && !input.includes(`maxlength="${length}"`)) errors.push(`docs/mocks/pages/${id}: ${label} takes at most ${length} characters in the app`);
    }
    for (const [, label, length] of source.matchAll(/<textarea[^\n]*?aria-label="([^"]+)"[^\n]*?maxlength="(\d+)"/g)) {
      const box = page.match(new RegExp(`<textarea[^>]*aria-label="${label}"[^>]*>`))?.[0];
      if (box && !box.includes(`maxlength="${length}"`)) errors.push(`docs/mocks/pages/${id}: ${label} takes at most ${length} characters in the app`);
    }
  }
  const maxPassword = openapi.match(/^    NewPassword:[^\n]*maxLength: (\d+)/m)?.[1];
  if (maxPassword) {
    for (const [dialog, fields] of [
      ['change-password', ['current-password', 'new-password']],
      ['add-person', ['password']], ['reset-password', ['password']],
    ]) {
      const html = read(`docs/mocks/dialogs/${dialog}/default.html`);
      for (const id of fields) {
        const input = html.match(new RegExp(`<input[^>]*\\bid="${id}"[^>]*>`))?.[0];
        if (input && !input.includes(`maxlength="${maxPassword}"`)) errors.push(`docs/mocks/dialogs/${dialog}: ${id} takes at most ${maxPassword} characters in the contract`);
      }
    }
  }

  // Editing a label starts with that label's own colour selected (L2-033).
  const editPage = read('docs/mocks/pages/labels/edit.html');
  const editedName = editPage.match(/<input id="name"[^>]*value="([^"]+)"/)?.[1];
  const editedColour = editedName && editPage.match(new RegExp(`<span class="tag tag--(\\w+)">${editedName}</span>`))?.[1];
  if (editedColour && !new RegExp(`role="radio" aria-checked="true" aria-label="${editedColour}"`).test(editPage)) {
    errors.push(`docs/mocks/pages/labels/edit.html: editing ${editedName} does not preselect its ${editedColour} colour`);
  }

  // Notification switches keep opt-in, blocked and unsupported rules, and Z targets only Undo toast actions (L2-008, L2-028, L2-048, L2-052).
  const unsupportedSwitch = read('docs/mocks/pages/notifications/unsupported.html').match(/<button[^>]*role="switch"[^>]*>/)?.[0];
  if (unsupportedSwitch && (!unsupportedSwitch.includes('aria-checked="false"') || !/\sdisabled\b/.test(unsupportedSwitch))) {
    errors.push('docs/mocks/pages/notifications/unsupported.html: unsupported notification switch must be off and disabled');
  }
  for (const blockedFile of [
    'docs/mocks/pages/notifications/blocked.html',
    'docs/mocks/notifications/permission/warning.html',
    'docs/mocks/notifications/permission/danger.html',
  ]) {
    const sw = read(blockedFile).match(/<button[^>]*role="switch"[^>]*>/)?.[0];
    if (sw && (!sw.includes('aria-checked="false"') || !/\bdata-stays-off\b/.test(sw))) {
      errors.push(`${blockedFile}: blocked or failed notification switch must stay off`);
    }
  }
  for (const file of list('docs/mocks/notifications/mail-toast').filter((name) => name.endsWith('.html')).sort()) {
    const region = read(file).split('<template')[0] ?? '';
    for (const [tag, body] of region.matchAll(/<a class="toast__action"[^>]*>([\s\S]*?)<\/a>/g)) {
      const isUndo = /^Undo\b/.test(body.trim());
      if (isUndo !== /\bdata-undo\b/.test(tag)) {
        errors.push(`${file}: toast action "${body.replace(/<[^>]*>/g, '').trim()}" ${isUndo ? 'is missing' : 'must not carry'} data-undo`);
      }
    }
  }

  // Follow mailbox changes names every Event type in the contract (L2-037).
  const followChanges = read('docs/detailed-designs/mailbox/follow-changes/README.md');
  const eventTypes = schemaOf('Event').match(/enum:\s*\[([^\]]+)\]/s)?.[1]?.split(',').map((s) => s.trim()).filter(Boolean) ?? [];
  if (followChanges && eventTypes.length) {
    for (const type of eventTypes) {
      if (!followChanges.includes(`\`${type}\``)) errors.push(`docs/detailed-designs/mailbox/follow-changes/README.md: missing event type ${type}`);
    }
  }

  // One row per detailed design, and every L2 covered or listed with a reason.
  const designRows = table('Detailed designs');
  const covered = new Set();
  for (const file of designFiles.filter((name) => /^docs\/detailed-designs\/[^/]+\/[^/]+\/README\.md$/.test(name))) {
    const link = `(${file.slice('docs/'.length)})`;
    const own = ids(section(read(file), 'Requirements'), l2);
    own.forEach((id) => covered.add(id));
    const folder = path.posix.dirname(file);
    if (!own.includes('L2-015') && designFiles.some(name =>
      name.startsWith(`${folder}/diagrams/sequence`) && name.endsWith('.puml') && read(name).includes('[L2-015]'))) {
      errors.push(`${file}: checks app scopes but omits L2-015`);
    }
    const found = designRows.filter((row) => row.Design?.includes(link));
    if (found.length !== 1) {
      errors.push(`${file}: ${found.length ? 'more than one row' : 'no row'} in docs/alignment.md`);
      continue;
    }
    // A design that goes through the shared limit traces it. Local sign-in states the block in L2-071.
    if (read(file).includes('RateLimiter') && !own.includes('L2-013') && !own.includes('L2-071')) errors.push(`${file}: uses RateLimiter and does not list L2-013`);
    checkRow(found[0], file);
    sameL2(found[0], own, file);
  }
  // A design's diagrams draw every Angular class its Implementation line links. The pairs named here are
  // known to be missing (O-37); remove each as it is drawn.
  const undrawn = new Set(['respond-to-mail:SettingsMail',
    'save-a-draft:RecipientField', 'save-a-draft:Connection', 'use-the-keyboard:Composer']);
  for (const file of designFiles.filter((name) => /^docs\/detailed-designs\/[^/]+\/[^/]+\/README\.md$/.test(name))) {
    const folder = path.posix.dirname(file);
    const diagrams = designFiles.filter((name) => name.startsWith(`${folder}/diagrams/`) && name.endsWith('.puml')).map(read).join('\n');
    const linked = read(file).split('**Implementation**')[1]?.split('\n\n')[0] ?? '';
    for (const [, link] of linked.matchAll(/\]\(([^)]*web\/src\/app\/[^)]*\.ts)\)/g)) {
      for (const [, name] of read(path.posix.join(folder, link)).matchAll(/^export class (\w+)/gm)) {
        if (!new RegExp(`\\b${name}\\b`).test(diagrams) && !undrawn.has(`${path.posix.basename(folder)}:${name}`))
          errors.push(`${file}: no diagram draws ${name}`);
      }
    }
  }

  // A design that a screen row links lists that screen's mock in its own row.
  for (const row of table('Screens')) {
    const id = row.Screen?.match(/`([^`]+)`/)?.[1];
    const screen = manifest.screens.find((entry) => entry.id === id);
    if (!screen) continue;
    for (const [, link] of (row['Detailed design'] ?? '').matchAll(/\((detailed-designs\/[^)]+)\)/g)) {
      const design = designRows.find((entry) => entry.Design?.includes(`(${link})`));
      if (design && !design.Mock?.includes(`mocks/${screen.kind}s/${id}/`)) errors.push(`${id}: ${link} does not list its mock`);
    }
  }
  // And the other way: a screen row links every design that lists its mock.
  for (const design of designRows) {
    const link = design.Design?.match(/\((detailed-designs\/[^)]+)\)/)?.[1];
    for (const [, id] of (design.Mock ?? '').matchAll(/mocks\/(?:page|dialog|notification)s\/([^/]+)\//g)) {
      const row = table('Screens').find((entry) => entry.Screen?.includes(`\`${id}\``));
      if (link && row && !row['Detailed design']?.includes(`(${link})`)) errors.push(`${id}: the row does not link ${link}, which lists its mock`);
    }
  }
  const excused = new Map(table('Requirements without a detailed design').map((row) => [row.L2?.match(l2)?.[0], row.Reason]));
  for (const id of [...defined].filter((name) => name.startsWith('L2-'))) {
    if (covered.has(id)) {
      if (excused.has(id)) errors.push(`${id}: listed as having no detailed design but is covered`);
    } else if (excused.get(id)) gaps.push(`${id}: no detailed design (${excused.get(id)})`);
    else errors.push(`${id}: no detailed design covers it and no reason is listed`);
  }

  return { errors, gaps };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { errors, gaps } = checkAlignment(fileURLToPath(new URL('..', import.meta.url)));
  for (const gap of gaps) console.log(`gap   ${gap}`);
  for (const error of errors) console.error(`FAIL  ${error}`);
  console.log(`\nAlignment: ${errors.length} problems, ${gaps.length} known gaps.`);
  process.exitCode = errors.length ? 1 : 0;
}
