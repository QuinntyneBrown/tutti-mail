import { Component, ElementRef, input, signal, viewChild, ViewEncapsulation } from '@angular/core';
import { Icon } from '../icon/icon';
import type { IconName } from '../icon/icons';

export interface MenuItem {
  label: string;
  icon?: IconName;
  href?: string;
  run?: () => void;
}

/** A button that opens a short menu. Arrows move, Enter chooses, Esc closes. */
@Component({
  selector: 'span[appMenu]',
  imports: [Icon],
  templateUrl: './menu.html',
  styleUrl: './menu.scss',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'menu' },
})
export class Menu {
  readonly label = input.required<string>({ alias: 'appMenu' });
  readonly items = input.required<MenuItem[]>();
  readonly icon = input<IconName>('ellipsis-vertical');
  readonly expanded = signal(false);
  private readonly button = viewChild.required<ElementRef<HTMLButtonElement>>('button');
  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');

  toggled(event: Event): void {
    const open = (event as ToggleEvent).newState === 'open';
    this.expanded.set(open);
    if (!open) return;
    const list = this.list().nativeElement;
    const button = this.button().nativeElement.getBoundingClientRect();
    list.style.left = `${Math.max(8, Math.min(button.right - list.offsetWidth, innerWidth - list.offsetWidth - 8))}px`;
    const below = button.bottom + 4;
    list.style.top = `${below + list.offsetHeight > innerHeight - 8 ? Math.max(8, button.top - list.offsetHeight - 4) : below}px`;
    this.entries()[0]?.focus();
  }

  private entries(): HTMLElement[] {
    return [...this.list().nativeElement.querySelectorAll<HTMLElement>('[role="menuitem"]')];
  }

  key(event: KeyboardEvent): void {
    const entries = this.entries();
    const at = entries.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: entries.length - 1 }[event.key];
    if (event.key === 'Tab') this.close();
    if (to === undefined) return;
    event.preventDefault();
    entries[(to + entries.length) % entries.length]?.focus();
  }

  choose(item: MenuItem): void {
    this.close();
    item.run?.();
  }

  close(): void {
    this.list().nativeElement.hidePopover();
  }
}
