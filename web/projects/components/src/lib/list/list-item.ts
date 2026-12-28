import { booleanAttribute, ChangeDetectionStrategy, Component, Directive, inject, input } from '@angular/core';
import { List } from './list';

/** The portrait before an item's text: `<tm-avatar tmListMedia>`. */
@Directive({ selector: '[tmListMedia]', host: { class: 'list__media' } })
export class ListMedia {}

/** The line that adds context or a next step: `<span tmListMeta>Thermostat schedule</span>`. */
@Directive({ selector: '[tmListMeta]', host: { class: 'list__meta' } })
export class ListMeta {}

/** The row of buttons at an item's end, beside its link and never inside it: `<span tmListActions>`. */
@Directive({ selector: '[tmListActions]', host: { class: 'list__actions' } })
export class ListActions {}

/**
 * `<li tmListItem>`: a portrait (`tmListMedia`), the primary text with its metadata (`tmListMeta`), and any
 * actions (`tmListActions`), in that order however they are written. Everything unmarked is primary text.
 *
 * The item is not a control. To make it open something, put an `a[tmLink]` around the primary text; further
 * buttons go beside it as actions, so no control is inside another. A disabled item is one whose link or button
 * is disabled.
 */
@Component({
  selector: 'li[tmListItem]',
  templateUrl: './list-item.html',
  styleUrl: './list-item.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': "'list__item list__item--' + list.variant()",
    '[class.list__item--selected]': 'selected()',
  },
})
export class ListItem {
  protected readonly list = inject(List);
  /** Marks the item as the chosen one. The page decides which; the item does not select itself. */
  readonly selected = input(false, { transform: booleanAttribute });
  /** Said before a selected item's content. */
  readonly selectedLabel = input('Selected');
}
