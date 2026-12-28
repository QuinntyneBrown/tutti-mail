// Traces to: TM-041, TM-042, L2-046, L2-048
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { press } from '../../testing/testing';
import { Button } from '../button/button';
import { ButtonGroup, type ButtonGroupVariant } from './button-group';

@Component({
  imports: [Button, ButtonGroup],
  templateUrl: './button-group.spec.html',
  styleUrl: './button-group.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly variant = signal<ButtonGroupVariant>('segmented');
  readonly label = signal('Show');
  readonly showLabel = signal(false);
  readonly filter = signal<'all' | 'unread'>('all');
  archived = 0;
}

async function open() {
  const fixture = TestBed.createComponent(Host);
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  await fixture.whenStable();
  const get = <E extends HTMLElement = HTMLButtonElement>(id: string) => root.querySelector<E>(`#${id}`)!;
  return { held: fixture.componentInstance, root, get, group: get<HTMLElement>('filters'), settle: () => fixture.whenStable() };
}

describe('ButtonGroup', () => {
  afterEach(() => document.body.replaceChildren());

  it('is a named group that is not a tab stop of its own (TM-042, L2-048)', async () => {
    const { group, held, settle } = await open();
    expect(group.getAttribute('role')).toBe('group');
    expect(group.getAttribute('aria-label')).toBe('Show');
    expect(group.getAttribute('tabindex')).toBeNull();
    held.label.set('Show conversations');
    await settle();
    expect(group.getAttribute('aria-label')).toBe('Show conversations');
  });

  it('shows its label when asked, and takes its name from the words shown (TM-042)', async () => {
    const { root, group, held, settle } = await open();
    expect(group.querySelector('.button-group__label')).toBeNull();
    expect(group.hasAttribute('aria-labelledby')).toBe(false);
    held.showLabel.set(true);
    await settle();
    const label = group.querySelector('.button-group__label')!;
    expect(label.textContent).toBe('Show');
    expect(group.getAttribute('aria-labelledby')).toBe(label.id);
    expect(group.hasAttribute('aria-label')).toBe(false);
    expect(group.firstElementChild).toBe(label);
    // Another group's label has its own id.
    const ids = [...root.querySelectorAll('.button-group__label')].map((element) => element.id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });

  it('takes each variant, segmented by default (TM-042)', async () => {
    const { group, get, held, settle } = await open();
    expect([...get('message').classList].sort()).toEqual(['button-group', 'button-group--segmented']);
    held.variant.set('toolbar');
    await settle();
    expect([...group.classList].sort()).toEqual(['button-group', 'button-group--toolbar']);
  });

  it('keeps the buttons native and in order, so Tab reaches each one (TM-041, L2-048)', async () => {
    const { group, get } = await open();
    const buttons = [...group.querySelectorAll('button')];
    expect(buttons.map((button) => button.textContent?.trim())).toEqual(['All', 'Unread']);
    expect(buttons.every((button) => button.parentElement === group && !button.hasAttribute('tabindex'))).toBe(true);
    get('all').focus();
    // No key is taken from the button: Space and Enter press it as the browser does, and arrows do not move.
    for (const key of [' ', 'Enter', 'ArrowRight', 'ArrowLeft', 'Home', 'End']) {
      expect(press(get('all'), key)).toBe(true);
    }
    expect(document.activeElement).toBe(get('all'));
  });

  it('leaves what is pressed to its host (TM-042, L2-048)', async () => {
    const { get, held, settle } = await open();
    const pressed = () => ['all', 'unread'].map((id) => get(id).getAttribute('aria-pressed'));
    expect(pressed()).toEqual(['true', 'false']);
    get('unread').click();
    await settle();
    expect(held.filter()).toBe('unread');
    expect(pressed()).toEqual(['false', 'true']);
  });

  it('adds no pressed state to an action, and a disabled one does not act (TM-041)', async () => {
    const { get, held } = await open();
    expect(get('archive').hasAttribute('aria-pressed')).toBe(false);
    get('archive').click();
    get('label').click();
    expect(held.archived).toBe(1);
    expect(get('label').disabled).toBe(true);
  });
});
