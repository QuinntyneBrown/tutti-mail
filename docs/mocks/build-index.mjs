// Writes index.html, the gallery of mocks, from screens.mjs.
import { writeFileSync } from 'node:fs';
import { SCREENS } from './screens.mjs';
const link = (s, state, extra = '') => `app.html?screen=${s}${state ? '&state=' + state : ''}${extra}`;
const groups = SCREENS.map(([name, items]) => `<section class="card"><h2>${name}</h2><ul class="table">${items.map(([s, st, label]) => `<li class="table__row"><span class="table__main"><a href="${link(s, st)}">${label}</a></span><a href="${link(s, st, '&theme=light')}">Light</a><a href="${link(s, st, '&theme=dark')}">Dark</a></li>`).join('')}</ul></section>`).join('\n');
writeFileSync(new URL('index.html', import.meta.url), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tutti Mail mocks</title>
<link rel="icon" href="../design/brand/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="../design/tokens.css">
<link rel="stylesheet" href="assets/mock.css">
<style>html, body { height: auto; } main { display: grid; gap: var(--space-5); max-width: 44rem; margin: 0 auto; padding: var(--space-6) var(--space-4); }</style>
</head>
<body>
<main>
<h1>Tutti Mail mocks</h1>
<p>Example data only. Keys work: J, K, E, #, Z, ?, ⌘K. Swipe rows on touch. The <a href="../design/README.md">design notes</a> explain each part.</p>
${groups}
</main>
</body>
</html>
`);
