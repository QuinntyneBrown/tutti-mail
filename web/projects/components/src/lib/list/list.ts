import { booleanAttribute, ChangeDetectionStrategy, Component, ElementRef, inject, input } from '@angular/core';

export type ListVariant = 'simple' | 'two-lines' | 'avatar' | 'interactive' | 'dividers';

/** Where a letter is being typed. A tick box, a radio button or a button is not such a place. */
const TYPING =
  'input:not([type=checkbox], [type=radio], [type=button], [type=submit]), textarea, select, [contenteditable]:not([contenteditable=false])';
/** What J and K can move to: the first of these in an item's text. */
const ACTION = ':scope > .list__text a[href], :scope > .list__text button:not(:disabled, [aria-disabled="true"])';

/**
 * `<ul tmList="two-lines" aria-label="People">` of `<li tmListItem>`: a native list in reading order. See
 * `ListItem` for what an item holds. Give the list a name where the page has no heading for it.
 *
 * Tab reaches the links and buttons the items hold, and nothing else. With `shortcuts` on, J and K also move
 * focus to the next or previous item's link or button, while focus is inside the list. Pass the person's
 * shortcut setting. A key the list uses is marked with `preventDefault`, so a page that handles J and K too
 * should leave a handled one alone.
 */
@Component({
  selector: 'ul[tmList], ol[tmList]',
  templateUrl: './list.html',
  styleUrl: './list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': "'list list--' + variant()",
    // Some browsers stop treating a list without bullets as a list.
    role: 'list',
    '(keydown)': 'move($event)',
  },
})
export class List {
  readonly variant = input('simple', {
    alias: 'tmList',
    transform: (value: ListVariant | ''): ListVariant => value || 'simple',
  });
  /** Turns on J and K. Off unless the page says the person's single-key shortcuts are on. */
  readonly shortcuts = input(false, { transform: booleanAttribute });

  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected move(pressed: Event): void {
    const event = pressed as KeyboardEvent;
    const step = event.key === 'j' ? 1 : event.key === 'k' ? -1 : 0;
    if (!step || !this.shortcuts() || event.defaultPrevented) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target as Element;
    // A list inside an item looks after its own keys.
    if (target.matches(TYPING) || target.closest('.list') !== this.element) return;

    const items = [...this.element.children];
    const from = items.findIndex((item) => item.contains(target));
    if (from < 0) return;
    event.preventDefault();
    for (let at = from + step; at >= 0 && at < items.length; at += step) {
      const action = items[at].matches('[hidden]') ? null : items[at].querySelector<HTMLElement>(ACTION);
      if (action) {
        action.focus();
        return;
      }
    }
  }
}
