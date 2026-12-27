// WCAG 2.2 contrast of every colour pair the design relies on, in both themes.
// Run: node docs/design/check-contrast.mjs
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../design-system/tokens/tokens.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const declarations = (selector) => {
  const start = css.indexOf(selector + ' {');
  if (start < 0) throw new Error(`No block ${selector}`);
  return Object.fromEntries([...css.slice(start, css.indexOf('}', start)).matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
};
const brand = declarations(':root');
const light = { ...brand, ...declarations(':root, [data-theme="light"]') };
const dark = { ...light, ...declarations(':root:not([data-theme="light"])') };
const forced = declarations('\n[data-theme="dark"]');
let failures = 0;
for (const [name, value] of Object.entries(declarations(':root:not([data-theme="light"])'))) {
  if (forced[name] !== value) { console.log(`FAIL forced dark ${name}: ${forced[name]} differs from ${value}`); failures++; }
}

const luminance = (hex) => {
  if (!/^#[0-9a-f]{6}$/i.test(hex ?? '')) throw new Error(`Not a solid colour: ${hex}`);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const pairs = [];
const add = (minimum, foregrounds, backgrounds) => foregrounds.forEach((f) => backgrounds.forEach((b) => pairs.push([`--color-${f}`, `--color-${b}`, minimum])));
const grounds = ['bg-canvas', 'bg-surface', 'bg-raised', 'bg-read', 'bg-selected'];
// Text, 4.5:1
add(4.5, ['fg-default', 'fg-muted'], [...grounds, 'bg-subtle', 'bg-hover']);
add(4.5, ['fg-subtle'], grounds);
add(4.5, ['fg-accent'], ['bg-surface', 'bg-raised', 'bg-read', 'bg-selected']);
add(4.5, ['fg-on-accent'], ['accent', 'accent-hover']);
add(4.5, ['fg-inverse', 'fg-inverse-accent'], ['bg-inverse']);
for (const tone of ['success', 'warning', 'danger']) add(4.5, [`${tone}-fg`], [`${tone}-bg`]);
add(4.5, ['danger-fg'], ['bg-raised', 'bg-surface']);
const labels = ['grey', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink'];
for (const c of labels) add(4.5, [`label-${c}-fg`], [`label-${c}-bg`]);
// Meaningful graphics and control edges, 3:1
add(3, ['brand'], ['bg-surface', 'bg-read', 'bg-selected', 'bg-canvas']);
add(3, ['focus-ring'], grounds);
add(3, ['border-strong'], ['bg-surface', 'bg-raised', 'bg-subtle']);
add(3, ['accent'], ['bg-surface', 'bg-raised']);
add(3, ['star'], ['bg-surface', 'bg-read', 'bg-selected']);
for (const c of labels) add(3, [`label-${c}-fg`], ['bg-canvas', 'bg-surface']); // label dots

for (const [theme, tokens] of [['light', light], ['dark', dark]]) {
  let tightest = Infinity, at = '';
  for (const [f, b, minimum] of pairs) {
    const resolve = (key) => {
      const alias = /^var\((--[\w-]+)\)$/.exec(tokens[key]);
      return alias ? resolve(alias[1]) : tokens[key];
    };
    const r = ratio(resolve(f), resolve(b));
    if (r < minimum) { console.log(`FAIL ${theme} ${f} on ${b}: ${r.toFixed(2)} < ${minimum}`); failures++; }
    else if (r / minimum < tightest) { tightest = r / minimum; at = `${f} on ${b} ${r.toFixed(2)}:1 (needs ${minimum})`; }
  }
  console.log(`${theme}: ${pairs.length} pairs checked; tightest passing: ${at}`);
}
console.log(failures ? `${failures} failures.` : 'All pairs pass.');
process.exit(failures ? 1 : 0);
