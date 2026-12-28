import {
  afterRenderEffect,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  model,
  output,
  viewChild,
} from '@angular/core';
import { Button } from '../button/button';
import { Divider } from '../divider/divider';
import { Icon } from '../icon/icon';
import type { IconName } from '../icon/icons';
import { anchorPanel } from '../shared/anchor-panel';
import { Shortcut } from '../shortcut/shortcut';

export interface MenuItem {
  label: string;
  icon?: IconName;
  shortcut?: readonly string[];
  /** Start a new section before this action. */
  section?: boolean;
  /** Supplying even false makes this a checkable action. The host updates it on chosen. */
  checked?: boolean;
  disabled?: boolean;
}

let menus = 0;

/** A menu button for infrequent commands. The host handles actions and global shortcuts. */
@Component({
  selector: 'tm-menu',
  imports: [Button, Divider, Icon, Shortcut],
  templateUrl: './menu.html',
  styleUrl: './menu.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'menu', '(keydown)': 'key($event)' },
})
export class Menu {
  readonly triggerLabel = input('More');
  readonly label = input('Mail actions');
  readonly items = input.required<readonly MenuItem[]>();
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly open = model(false);
  readonly chosen = output<MenuItem>();
  protected readonly unavailable = computed(() => this.disabled() || !this.items().length);
  protected readonly id = `tm-menu-${++menus}`;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly trigger = viewChild.required<Button, ElementRef<HTMLButtonElement>>('trigger', { read: ElementRef });
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private last = false;
  private prefix = '';
  private typedAt = 0;

  constructor() {
    effect(() => {
      if (this.unavailable() && this.open()) this.open.set(false);
    });

    afterRenderEffect((cleanup) => {
      const panel = this.panel().nativeElement;
      if (!this.open()) {
        panel.hidePopover?.();
        return;
      }
      cleanup(anchorPanel(this.host, this.trigger().nativeElement, panel, () => this.open.set(false)));
      const entries = this.entries();
      entries[this.last ? entries.length - 1 : 0]?.focus();
      this.last = false;
      this.prefix = '';
    });
  }

  private entries() {
    return this.panel().nativeElement.querySelectorAll('button');
  }

  protected choose(item: MenuItem) {
    if (item.disabled || !this.open() || this.unavailable()) return;
    this.close();
    this.chosen.emit(item);
  }

  private close() {
    this.open.set(false);
    this.trigger().nativeElement.focus();
  }

  protected key(event: KeyboardEvent) {
    if (event.defaultPrevented || event.isComposing || this.unavailable()) return;
    const key = event.key;
    // Native buttons dispatch the click. Keep their keys out of mailbox shortcuts.
    if (key === 'Enter' || key === ' ') {
      event.stopPropagation();
      return;
    }
    if (!this.open()) {
      if (key !== 'ArrowDown' && key !== 'ArrowUp') return;
      this.last = key === 'ArrowUp';
      this.open.set(true);
    } else if (key === 'Tab') {
      this.close();
      return;
    } else if (key === 'Escape') {
      this.close();
    } else {
      const entries = this.entries();
      const at = Array.from(entries).findIndex(entry => entry === document.activeElement);
      const count = entries.length;
      let next: number;
      switch (key) {
        case 'ArrowDown': next = (at + 1) % count; break;
        case 'ArrowUp': next = (at + count - 1) % count; break;
        case 'Home': next = 0; break;
        case 'End': next = count - 1; break;
        default:
          if (key.length !== 1 || event.ctrlKey || event.altKey || event.metaKey) return;
          next = this.match(key.toLocaleLowerCase(), at, event.timeStamp);
      }
      if (key.length !== 1) this.prefix = '';
      entries[next]?.focus();
    }
    event.preventDefault();
    event.stopPropagation();
  }

  private match(letter: string, at: number, now: number) {
    const items = this.items();
    const find = (prefix: string, start: number) => {
      for (let i = 0; i < items.length; i++) {
        const index = (start + i) % items.length;
        if (items[index].label.toLocaleLowerCase().startsWith(prefix)) return index;
      }
      return -1;
    };
    // Extend a recent match from the current row. Repeated initials cycle instead.
    const extend = this.prefix && this.prefix !== letter && now - this.typedAt < 500;
    this.typedAt = now;
    if (extend) {
      const index = find(this.prefix + letter, Math.max(0, at));
      if (index !== -1) {
        this.prefix += letter;
        return index;
      }
    }
    this.prefix = letter;
    return find(letter, at + 1);
  }
}
