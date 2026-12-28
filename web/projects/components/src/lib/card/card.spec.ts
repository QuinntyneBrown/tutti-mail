// Traces to: TM-041, TM-042, L2-046, L2-048
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Card } from './card';
import { CardActions, CardHeader, CardMedia } from './card-parts';

@Component({
  imports: [Card, CardActions, CardHeader, CardMedia],
  templateUrl: './card.spec.html',
  styleUrl: './card.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly selected = signal(false);
  readonly native = signal(false);
  edits = 0;
}

async function open(native = false) {
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.native.set(native);
  await fixture.whenStable();
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  return {
    held: fixture.componentInstance,
    card: root.querySelector('.card') as HTMLElement,
    settle: () => fixture.whenStable(),
  };
}

// The marker for assistive technology is not one of the card’s parts.
const parts = (card: Element) => [...card.children].filter((child) => !child.matches('.card__state'));

describe('Card', () => {
  afterEach(() => document.body.replaceChildren());

  it('draws media, heading, details and actions in that order, however they are written (TM-041, L2-048)', async () => {
    const { card } = await open();
    expect(parts(card).map((part) => part.textContent!.replace(/\s+/g, ' ').trim())).toEqual([
      'SO',
      'Your accountShown on outgoing mail.',
      'Open profile',
      'Sam Okafor',
      'Edit',
    ]);
    expect(card.querySelector('.card__media')!.textContent).toBe('SO');
    expect(card.querySelector('.card__head h2')!.textContent).toBe('Your account');
    expect(card.querySelector('.card__actions button')).not.toBeNull();
  });

  it('adds no tab stop or role, so Tab reaches the action only (TM-041, L2-048)', async () => {
    const { card } = await open();
    expect(card.tagName).toBe('SECTION');
    expect(card.getAttribute('aria-labelledby')).toBe('account');
    expect(card.hasAttribute('tabindex')).toBe(false);
    expect(card.hasAttribute('role')).toBe(false);
    const reachable = [...card.querySelectorAll('a[href], button, [tabindex]')].map((el) => el.tagName);
    expect(reachable).toEqual(['A', 'BUTTON']);
  });

  it('leaves the link and the action to work as the browser does them (TM-041, L2-048)', async () => {
    const { card, held } = await open();
    expect(card.querySelector('a')!.getAttribute('href')).toBe('#profile');
    card.querySelector('button')!.click();
    expect(held.edits).toBe(1);
    card.querySelector<HTMLElement>('.details')!.click();
    expect(held.edits).toBe(1);
  });

  it('says that it is selected, in words and not by colour alone (TM-041, L2-048)', async () => {
    const { card, held, settle } = await open();
    expect(card.classList).not.toContain('card--selected');
    expect(card.querySelector('.card__state')).toBeNull();
    held.selected.set(true);
    await settle();
    expect(card.classList).toContain('card--selected');
    expect(card.firstElementChild!.matches('.card__state')).toBe(true);
    expect(card.firstElementChild!.textContent!.trim()).toBe('Selected');
    expect(getComputedStyle(card.firstElementChild!).position).toBe('absolute');
  });

  it('can be a native list item, keeping its semantics (TM-041, L2-048)', async () => {
    const { card } = await open(true);
    expect(card.tagName).toBe('LI');
    expect(card.textContent!.trim()).toBe('Sam Okafor');
  });

  it('never reorders its parts, so actions stay below the details (TM-042, L2-046)', async () => {
    const { card } = await open();
    const style = getComputedStyle(card);
    expect(style.display).toBe('grid');
    for (const child of card.children) expect(['', '0']).toContain(getComputedStyle(child).order);
    expect(getComputedStyle(card.querySelector('.card__actions')!).flexWrap).toBe('wrap');
  });

  it('stays hidden when it is hidden (TM-041)', async () => {
    const { card } = await open();
    card.hidden = true;
    expect(getComputedStyle(card).display).toBe('none');
  });
});
