// Draws the Tutti Mail mark, lockups and icons. Run: node docs/design/brand/make.mjs
// The drawing is Magic Patterns "Logo and Wordmark" (nVFaeoNvvkdterZSkwrvfi, shared/Brand.tsx), copied exactly.
import { writeFileSync } from 'node:fs';
const out = (name, body) => writeFileSync(new URL(name, import.meta.url), body + '\n');

// The open flap is also a roof: mail that stays home. Two solid shapes, one Signal.
const ROOF = 'M28.49 5.02A6 6 0 0 1 35.51 5.02L54.49 18.69A4 4 0 0 1 54.49 25.19L35.51 38.86A6 6 0 0 1 28.49 38.86L9.51 25.19A4 4 0 0 1 9.51 18.69Z';
const BODY = 'M5 30.67A2.2 2.2 0 0 1 8.49 28.89L26.39 41.78A9.6 9.6 0 0 0 37.61 41.78L55.51 28.89A2.2 2.2 0 0 1 59 30.67V49.5A12 12 0 0 1 47 61.5H17A12 12 0 0 1 5 49.5Z';
// Redrawn for 24 px and under: a wider gap, firmer corners and edges on whole pixels at 16 px.
const SMALL_ROOF = 'M29.71 1.61A4 4 0 0 1 34.29 1.61L57.19 17.63A2.4 2.4 0 0 1 57.19 21.57L33.72 38A3 3 0 0 1 30.28 38L6.81 21.57A2.4 2.4 0 0 1 6.81 17.63Z';
const SMALL_BODY = 'M4 29.51A1.6 1.6 0 0 1 6.52 28.2L28.56 43.63A6 6 0 0 0 35.44 43.63L57.48 28.2A1.6 1.6 0 0 1 60 29.51V54A10 10 0 0 1 50 64H14A10 10 0 0 1 4 54Z';

// One closed outline per letter ("tt" is one shape).
const LETTERS = [
  /* t  */ 'M5.5 19.4A2.4 2.4 0 0 1 7.9 17L16.1 17A2.4 2.4 0 0 1 18.5 19.4L18.5 33A1 1 0 0 0 19.5 34L28.6 34A2.4 2.4 0 0 1 31 36.4L31 44.6A2.4 2.4 0 0 1 28.6 47L19.5 47A1 1 0 0 0 18.5 48L18.5 61A8 8 0 0 0 26.5 69L28.6 69A2.4 2.4 0 0 1 31 71.4L31 79.6A2.4 2.4 0 0 1 28.6 82L26.5 82A21 21 0 0 1 5.5 61L5.5 48A1 1 0 0 0 4.5 47L3.4 47A2.4 2.4 0 0 1 1 44.6L1 36.4A2.4 2.4 0 0 1 3.4 34L4.5 34A1 1 0 0 0 5.5 33Z',
  /* u  */ 'M41 36.4A2.4 2.4 0 0 1 43.4 34L51.6 34A2.4 2.4 0 0 1 54 36.4L54 57.5A11.5 11.5 0 0 0 77 57.5L77 36.4A2.4 2.4 0 0 1 79.4 34L87.6 34A2.4 2.4 0 0 1 90 36.4L90 57.5A24.5 24.5 0 0 1 41 57.5Z',
  /* tt */ 'M103.5 19.4A2.4 2.4 0 0 1 105.9 17L114.1 17A2.4 2.4 0 0 1 116.5 19.4L116.5 33A1 1 0 0 0 117.5 34L136.5 34A1 1 0 0 0 137.5 33L137.5 19.4A2.4 2.4 0 0 1 139.9 17L148.1 17A2.4 2.4 0 0 1 150.5 19.4L150.5 33A1 1 0 0 0 151.5 34L160.6 34A2.4 2.4 0 0 1 163 36.4L163 44.6A2.4 2.4 0 0 1 160.6 47L151.5 47A1 1 0 0 0 150.5 48L150.5 61A8 8 0 0 0 158.5 69L160.6 69A2.4 2.4 0 0 1 163 71.4L163 79.6A2.4 2.4 0 0 1 160.6 82L158.5 82A21 21 0 0 1 137.5 61L137.5 48A1 1 0 0 0 136.5 47L117.5 47A1 1 0 0 0 116.5 48L116.5 61A8 8 0 0 0 124.5 69L125.1 69A2.4 2.4 0 0 1 127.5 71.4L127.5 79.6A2.4 2.4 0 0 1 125.1 82L124.5 82A21 21 0 0 1 103.5 61L103.5 48A1 1 0 0 0 102.5 47L101.4 47A2.4 2.4 0 0 1 99 44.6L99 36.4A2.4 2.4 0 0 1 101.4 34L102.5 34A1 1 0 0 0 103.5 33Z',
  /* i  */ 'M174 36.4A2.4 2.4 0 0 1 176.4 34L184.6 34A2.4 2.4 0 0 1 187 36.4L187 79.6A2.4 2.4 0 0 1 184.6 82L176.4 82A2.4 2.4 0 0 1 174 79.6Z',
  /* m  */ 'M221 55.5A21.5 21.5 0 0 1 257.5 40.1A21.5 21.5 0 0 1 294 55.5V79.6A2.4 2.4 0 0 1 291.6 82H283.4A2.4 2.4 0 0 1 281 79.6V55.5A8.5 8.5 0 0 0 264 55.5V79.6A2.4 2.4 0 0 1 261.6 82H253.4A2.4 2.4 0 0 1 251 79.6V55.5A8.5 8.5 0 0 0 234 55.5V79.6A2.4 2.4 0 0 1 231.6 82H223.4A2.4 2.4 0 0 1 221 79.6Z',
  /* a  */ 'M304.5 57.5A24.5 24.5 0 0 1 353.5 57.5L353.5 79.6A2.4 2.4 0 0 1 351.1 82L329 82A24.5 24.5 0 0 1 304.5 57.5ZM329 46A11.5 11.5 0 0 0 329 69L339 69A1.5 1.5 0 0 0 340.5 67.5L340.5 57.5A11.5 11.5 0 0 0 329 46Z',
  /* i  */ 'M366 36.4A2.4 2.4 0 0 1 368.4 34L376.6 34A2.4 2.4 0 0 1 379 36.4L379 79.6A2.4 2.4 0 0 1 376.6 82L368.4 82A2.4 2.4 0 0 1 366 79.6Z',
  /* l  */ 'M391.5 16.4A2.4 2.4 0 0 1 393.9 14L402.1 14A2.4 2.4 0 0 1 404.5 16.4L404.5 61A8 8 0 0 0 412.5 69L413.6 69A2.4 2.4 0 0 1 416 71.4L416 79.6A2.4 2.4 0 0 1 413.6 82L412.5 82A21 21 0 0 1 391.5 61Z',
].join('');
// The dots of both i's are the roof again, in miniature.
const DOT = 'M-1.29 -8.07A2.2 2.2 0 0 1 1.29 -8.07L10.81 -1.22A1.5 1.5 0 0 1 10.81 1.22L1.29 8.07A2.2 2.2 0 0 1 -1.29 8.07L-10.81 1.22A1.5 1.5 0 0 1 -10.81 -1.22Z';

const mark = (small = false) =>
  `<path class="lockup__node" d="${small ? SMALL_ROOF : ROOF}"/><path class="lockup__ink" d="${small ? SMALL_BODY : BODY}"/>`;
const word =
  `<path class="lockup__ink" d="${LETTERS}"/>` +
  `<path class="lockup__node" d="${DOT}" transform="translate(180.5 20.3)"/>` +
  `<path class="lockup__ink" d="${DOT}" transform="translate(372.5 20.3)"/>`;
// The envelope stands on the baseline and its shoulders meet the x-height.
const lockup = `<g transform="translate(-6.8 -9.45) scale(1.4545)">${mark()}</g><g transform="translate(104 -2)">${word}</g>`;
// Mark over wordmark, for square and narrow spaces.
const stacked = `<g transform="translate(115.7 -11) scale(2.9)">${mark()}</g><g transform="translate(0 187)">${word}</g>`;

const colours = (ink) => `.lockup__node{fill:#e8432a}.lockup__ink{fill:${ink}}`;
const light = `<style>${colours('#16151a')}</style>`;
const dark = `<style>${colours('#f4f1ec')}</style>`;
const themed = `<style>${colours('#16151a')}@media (prefers-color-scheme:dark){${colours('#f4f1ec')}}</style>`;
const svg = (box, body, size = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg"${size} viewBox="${box}" role="img" aria-label="Tutti Mail">${body}</svg>`;

out('mark.svg', svg('0 0 64 64', themed + mark()));
out('favicon.svg', svg('0 0 64 64', themed + mark(true)));
out('lockup.svg', svg('0 -7 520 88', light + lockup, ' width="520" height="88"'));
out('lockup-dark.svg', svg('0 -7 520 88', dark + lockup, ' width="520" height="88"'));
out('lockup-stacked.svg', svg('0 0 417 269', themed + stacked));

// Inline versions for the mocks: no <style>, colours come from the page's tokens.
const inline = (modifier, box, body) => `<svg class="lockup${modifier}" viewBox="${box}" role="img" aria-label="Tutti Mail">${body}</svg>`;
out('inline.js', `// Generated by make.mjs.\nexport const BRAND = ${JSON.stringify({
  mark: inline(' lockup--mark', '0 0 64 64', mark()),
  opening: inline(' lockup--mark lockup--opening', '0 0 64 64', mark()),
  lockup: inline('', '0 -7 520 88', lockup),
})};`);

// The installed app. Its colours are fixed in both themes, and only this tile is lit from above.
// The full-bleed one is for systems that cut their own shape; its mark stays inside the 80% safe circle.
const gradient = (id, from, to) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`;
const icon = (radius, scale) =>
  `<defs>${gradient('tile', '#34303d', '#1d1b23')}${gradient('roof', '#ff6a47', '#dc3820')}</defs>` +
  `<rect width="512" height="512" rx="${radius}" fill="url(#tile)"/>` +
  `<g transform="translate(256 256) scale(${scale}) translate(-32 -32.7)"><path d="${ROOF}" fill="url(#roof)"/><path d="${BODY}" fill="#f6f3ee"/></g>`;
out('app-icon.svg', svg('0 0 512 512', icon(116, 5.7)));
out('app-icon-maskable.svg', svg('0 0 512 512', icon(0, 5)));
