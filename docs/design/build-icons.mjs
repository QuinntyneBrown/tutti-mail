// Read local Lucide paths for inlining into static HTML. See icons/LICENSE.
import { readdirSync, readFileSync } from 'node:fs';
const dir = new URL('icons/', import.meta.url);
export const icons = Object.fromEntries(
  readdirSync(dir).filter((f) => f.endsWith('.svg')).sort().map((f) => [
    f.slice(0, -4),
    readFileSync(new URL(f, dir), 'utf8').replace(/^[\s\S]*?<svg[\s\S]*?>/, '').replace(/<\/svg>\s*$/, '').replace(/\s*\n\s*/g, ''),
  ]),
);
