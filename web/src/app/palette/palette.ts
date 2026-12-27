import { Component, computed, inject, signal, ViewEncapsulation } from '@angular/core';
import { Commands } from '../core/commands';
import { Ui } from '../core/ui';
import { Dialog } from '../dialog/dialog';
import { Icon } from '../icon/icon';

interface Entry {
  title: string;
  icon: import('../icon/icons').IconName;
  keys?: string[];
  section: string;
  run: () => void;
}

/** ⌘K: actions first, then places, then searching for what was typed. */
@Component({
  selector: 'div[appPalette]',
  imports: [Dialog, Icon],
  templateUrl: './palette.html',
  styleUrl: './palette.scss',
  encapsulation: ViewEncapsulation.None,
})
export class Palette {
  readonly ui = inject(Ui);
  private readonly commands = inject(Commands).available();
  readonly typed = signal('');
  readonly active = signal(0);

  readonly entries = computed<(Entry & { heading: string; parts: [string, string, string] })[]>(() => {
    const typed = this.typed().trim();
    const needle = typed.toLowerCase();
    const found: Entry[] = this.commands.filter((c) => c.title.toLowerCase().includes(needle));
    if (typed) found.push({ title: `Search all mail for “${typed}”`, icon: 'search', section: 'Mail', run: () => this.ui.search(typed) });
    return found.map((entry, i) => {
      const at = needle ? entry.title.toLowerCase().indexOf(needle) : -1;
      const parts: [string, string, string] = at < 0 ? [entry.title, '', ''] : [entry.title.slice(0, at), entry.title.slice(at, at + needle.length), entry.title.slice(at + needle.length)];
      return { ...entry, parts, heading: entry.section === found[i - 1]?.section ? '' : entry.section };
    });
  });

  type(value: string): void {
    this.typed.set(value);
    this.active.set(0);
  }

  key(event: KeyboardEvent): void {
    const count = this.entries().length;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.active.update((i) => (i + (event.key === 'ArrowDown' ? 1 : -1) + count) % count);
      requestAnimationFrame(() => document.getElementById(`command-${this.active()}`)?.scrollIntoView({ block: 'nearest' }));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      this.run(this.entries()[this.active()]);
    }
  }

  run(entry: Entry | undefined): void {
    if (!entry) return;
    this.ui.overlay.set(null);
    // After the dialog has given focus back.
    setTimeout(() => entry.run());
  }
}
