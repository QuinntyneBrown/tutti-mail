// The single keys of the shortcut sheet.
import type { Toasts } from '../core/toast';
import type { Ui } from '../core/ui';

const PLACES: Record<string, string> = { i: '/inbox', s: '/starred', t: '/sent', d: '/drafts', a: '/all' };

export function shortcut(leader: string, key: string, ui: Ui, toasts: Toasts, page: boolean): (() => void) | undefined {
  if (leader === 'g') return PLACES[key] ? () => ui.go(PLACES[key]) : undefined;
  const everywhere: Record<string, () => void> = {
    c: () => ui.write(),
    z: () => toasts.undo(),
    '/': () => ui.focusSearch(),
    '?': () => ui.overlay.set('shortcuts'),
  };
  if (page) return everywhere[key];
  const inMail: Record<string, () => void> = {
    j: () => ui.move(1),
    k: () => ui.move(-1),
    Enter: () => {
      // With nothing pointed at, Enter reads what is new.
      const row = ui.targets()[0] ?? ui.newest();
      if (row) ui.open(row);
    },
    e: () => void ui.act('archive'),
    '#': () => void ui.act('bin'),
    '!': () => void ui.act('spam'),
    u: () => ui.toggleRead(),
    s: () => ui.toggleStar(),
    l: () => ui.chooseLabels(),
    x: () => {
      const id = ui.cursor();
      if (id) ui.toggle(id);
    },
    r: () => ui.reply(),
    a: () => ui.reply(true),
    f: () => ui.forward(),
  };
  inMail['ArrowDown'] = inMail['j'];
  inMail['ArrowUp'] = inMail['k'];
  const run = everywhere[key] ?? inMail[key];
  // With nothing pointed at, a key that acts on a conversation points first: you see what it will act on.
  if (['e', '#', '!', 'u', 's', 'l', 'x'].includes(key) && !ui.targets().length) return () => ui.move(1);
  return run;
}
