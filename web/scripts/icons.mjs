// Turns docs/design/icons/*.svg into src/app/icon/icons.ts. Run from anywhere: node web/scripts/icons.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const from = new URL('../../docs/design/icons/', import.meta.url);
const lines = readdirSync(from)
  .filter((file) => file.endsWith('.svg'))
  .sort()
  .map((file) => {
    const body = readFileSync(new URL(file, from), 'utf8')
      .replace(/^[\s\S]*?<svg[\s\S]*?>/, '')
      .replace(/<\/svg>\s*$/, '')
      .replace(/\s*\n\s*/g, '');
    return `  '${file.slice(0, -4)}':\n    '${body}',\n`;
  });
writeFileSync(
  new URL('../src/app/icon/icons.ts', import.meta.url),
  `// From docs/design/icons (Lucide, ISC licence). Regenerate with: node web/scripts/icons.mjs\nexport const ICONS = {\n${lines.join('')}} as const;\n\nexport type IconName = keyof typeof ICONS;\n`,
);
