import { inject, Injectable } from '@angular/core';
import type { IconName } from '../icon/icons';
import { LabelStore } from './labels';
import { MailStore } from './mail';
import { SessionStore } from './session';
import { Threads } from './threads';
import { Toasts } from './toast';
import { Ui } from './ui';

export interface Command {
  title: string;
  icon: IconName;
  /** As shown: ['G', 'I']. */
  keys?: string[];
  section: 'Actions' | 'Go to';
  run: () => void;
}

export const KEY_SHEET: [string, [string, string[]][]][] = [
  ['Move', [['Next / previous', ['J', 'K', '↓', '↑']], ['Open', ['↵']], ['Back to list', ['Esc']], ['Go to inbox', ['G', 'I']], ['Go to starred', ['G', 'S']], ['Go to sent', ['G', 'T']], ['Go to drafts', ['G', 'D']], ['Go to all mail', ['G', 'A']]]],
  ['Act', [['Archive', ['E']], ['Bin', ['#']], ['Report spam', ['!']], ['Read / unread', ['U']], ['Star', ['S']], ['Label', ['L']], ['Select', ['X']], ['Undo', ['Z']]]],
  ['Write and find', [['Write', ['C']], ['Reply', ['R']], ['Reply all', ['A']], ['Forward', ['F']], ['Send', ['⌘', '↵']], ['Attach a file', ['⇧', '⌘', 'A']], ['Search', ['/']], ['Command palette', ['⌘', 'K']], ['This sheet', ['?']]]],
];

/** Everything that can be done from the palette, and which of it applies right now. */
@Injectable({ providedIn: 'root' })
export class Commands {
  private readonly ui = inject(Ui);
  private readonly mail = inject(MailStore);
  private readonly threads = inject(Threads);
  private readonly session = inject(SessionStore);
  private readonly labels = inject(LabelStore);
  private readonly toasts = inject(Toasts);

  available(): Command[] {
    const ui = this.ui;
    const commands: Command[] = [];
    const act = (title: string, icon: IconName, run: () => void, keys?: string[]) => commands.push({ title, icon, keys, run, section: 'Actions' });
    const go = (title: string, icon: IconName, path: string, keys?: string[]) => commands.push({ title, icon, keys, run: () => ui.go(path), section: 'Go to' });

    const targets = ui.targets();
    const noun = targets.length > 1 ? `${targets.length} conversations` : 'this conversation';
    const view = this.mail.view().name;
    if (targets.length && view !== 'drafts') {
      if (view === 'bin') {
        act(`Restore ${noun}`, 'undo-2', () => void ui.act('restore'));
        act(`Delete ${noun} for good`, 'x', () => void ui.act('deleteForever'));
      } else {
        if (view === 'spam') act(`Mark ${noun} as not spam`, 'inbox', () => void ui.act('notSpam'));
        else {
          act(`Archive ${noun}`, 'archive', () => void ui.act('archive'), ['E']);
          act(`Report ${noun} as spam`, 'shield-alert', () => void ui.act('spam'), ['!']);
        }
        act(`Move ${noun} to the bin`, 'trash-2', () => void ui.act('bin'), ['#']);
      }
      if (view !== 'inbox') act(`Move ${noun} to the inbox`, 'inbox', () => void ui.act('moveToInbox'));
      act('Mark as read or unread', 'mail-open', () => ui.toggleRead(), ['U']);
      act('Star or unstar', 'star', () => ui.toggleStar(), ['S']);
      act(`Label ${noun}`, 'tag', () => ui.chooseLabels(), ['L']);
    }
    act('Write a message', 'pencil', () => ui.write(), ['C']);
    if (this.threads.openId()) {
      act('Reply', 'reply', () => ui.reply(), ['R']);
      act('Reply all', 'reply-all', () => ui.reply(true), ['A']);
      act('Forward', 'forward', () => ui.forward(), ['F']);
    }
    act('Undo the last action', 'undo-2', () => this.toasts.undo(), ['Z']);
    act('Show keyboard shortcuts', 'keyboard', () => ui.overlay.set('shortcuts'), ['?']);
    act('Change theme', 'sun', () => ui.go('/settings/appearance'));
    act(
      this.session.settings().density === 'compact' ? 'Use comfortable rows' : 'Use compact rows',
      'rows-3',
      () => void this.session.update({ settings: { density: this.session.settings().density === 'compact' ? 'comfortable' : 'compact' } }),
    );
    act('Sign out', 'log-out', () => void this.session.signOut());

    go('Inbox', 'inbox', '/inbox', ['G', 'I']);
    go('Starred', 'star', '/starred', ['G', 'S']);
    go('Sent', 'send', '/sent', ['G', 'T']);
    go('Drafts', 'file-text', '/drafts', ['G', 'D']);
    go('All mail (archive)', 'archive', '/all', ['G', 'A']);
    go('Spam', 'shield-alert', '/spam');
    go('Bin', 'trash-2', '/bin');
    for (const label of this.labels.own()) go(`Label: ${label.name}`, 'tag', `/label/${label.id}`);
    go('Settings', 'settings', '/settings/profile');
    go('Labels', 'tag', '/labels');
    go('Connected apps', 'plug', '/apps');
    go('Connection help', 'circle-alert', '/connect');
    if (this.session.account()?.role === 'owner') go('People', 'users', '/people');
    return commands;
  }
}
