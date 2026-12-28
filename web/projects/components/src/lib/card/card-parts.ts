import { Directive } from '@angular/core';

/** The picture or portrait at the top of a card: `<tm-avatar tmCardMedia>` or `<img tmCardMedia alt="…">`. */
@Directive({ selector: '[tmCardMedia]', host: { class: 'card__media' } })
export class CardMedia {}

/** The card's heading, and a line about it: `<header tmCardHeader><h2>…</h2><p>…</p></header>`. */
@Directive({ selector: '[tmCardHeader]', host: { class: 'card__head' } })
export class CardHeader {}

/** The row of actions at the foot of a card. */
@Directive({ selector: '[tmCardActions]', host: { class: 'card__actions' } })
export class CardActions {}
