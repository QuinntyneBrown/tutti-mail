// Traces to: L2-046, L2-047, L2-048
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Icon } from '../icon/icon';
import { Button, type ButtonSize, type ButtonVariant } from './button';

@Component({
  imports: [Button, Icon],
  templateUrl: './button.spec.html',
  styleUrl: './button.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly variant = signal<ButtonVariant | ''>('');
  readonly size = signal<ButtonSize>('md');
  readonly block = signal(false);
  readonly disabled = signal(false);
  readonly loading = signal(false);
  readonly loadingLabel = signal('');
  readonly pressed = signal<boolean | undefined>(undefined);
  readonly expanded = signal<boolean | undefined>(undefined);
  clicks = 0;
  submits = 0;
  submit(event: Event) {
    event.preventDefault();
    this.submits++;
  }
}

async function open() {
  const fixture = TestBed.createComponent(Host);
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  await fixture.whenStable();
  const held = fixture.componentInstance;
  const get = (id: string) => root.querySelector<HTMLButtonElement>(`#${id}`)!;
  return { held, get, button: get('subject'), settle: () => fixture.whenStable() };
}

describe('Button', () => {
  afterEach(() => document.body.replaceChildren());

  it('is a native button that acts once for each activation (TM-041, L2-048)', async () => {
    const { button, held } = await open();
    expect(button.tagName).toBe('BUTTON');
    expect(button.textContent?.trim()).toBe('Send');
    expect(button.getAttribute('tabindex')).toBeNull();
    button.click();
    expect(held.clicks).toBe(1);
  });

  it('does not submit a form unless asked to (L2-048)', async () => {
    const { button, get, held } = await open();
    expect(button.type).toBe('button');
    expect(get('submit').type).toBe('submit');
    button.click();
    expect(held.submits).toBe(0);
    get('submit').click();
    expect(held.submits).toBe(1);
  });

  it('takes each variant, secondary by default (TM-042)', async () => {
    const { button, held, settle } = await open();
    expect([...button.classList].sort()).toEqual(['button', 'button--md', 'button--secondary']);
    for (const variant of ['primary', 'secondary', 'ghost', 'link', 'danger'] as const) {
      held.variant.set(variant);
      await settle();
      expect([...button.classList]).toContain(`button--${variant}`);
      expect([...button.classList].filter((name) => /--(primary|secondary|ghost|link|danger)$/.test(name))).toHaveLength(1);
    }
  });

  it('takes a size and fills its line as a block (L2-046)', async () => {
    const { button, held, settle } = await open();
    for (const size of ['sm', 'lg', 'md'] as const) {
      held.size.set(size);
      await settle();
      expect([...button.classList].filter((name) => /--(sm|md|lg)$/.test(name))).toEqual([`button--${size}`]);
    }
    expect(button.classList.contains('button--block')).toBe(false);
    held.block.set(true);
    await settle();
    expect(button.classList.contains('button--block')).toBe(true);
  });

  it('keeps projected icons decorative, and an icon alone takes a name (TM-042)', async () => {
    const { get } = await open();
    const leading = get('leading');
    expect(leading.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(leading.textContent?.trim()).toBe('Write');
    const content = (id: string) => [...get(id).querySelector('.button__content')!.childNodes]
      .filter((node) => node.nodeType === 1 || node.textContent?.trim())
      .map((node) => node.nodeName.toLowerCase());
    expect(content('leading')).toEqual(['svg', '#text']);
    expect(content('trailing')).toEqual(['#text', 'svg']);
    expect(get('icon-only').getAttribute('aria-label')).toBe('Write');
    expect(get('icon-only').textContent?.trim()).toBe('');
  });

  it('cannot be used while disabled (TM-041)', async () => {
    const { button, held, settle } = await open();
    held.disabled.set(true);
    await settle();
    expect(button.disabled).toBe(true);
    button.click();
    expect(held.clicks).toBe(0);
    held.disabled.set(false);
    await settle();
    expect(button.hasAttribute('disabled')).toBe(false);
  });

  it('keeps focus while loading and does not act again (L2-048)', async () => {
    const { get, held, settle } = await open();
    const submit = get('submit');
    submit.focus();
    held.loading.set(true);
    await settle();
    expect(submit.disabled).toBe(false);
    expect(document.activeElement).toBe(submit);
    expect(submit.getAttribute('aria-busy')).toBe('true');
    expect(submit.getAttribute('aria-disabled')).toBe('true');
    submit.click();
    submit.querySelector<HTMLElement>('.button__content')!.click();
    expect(held.submits).toBe(0);
    get('subject').click();
    expect(held.clicks).toBe(0);
    held.loading.set(false);
    await settle();
    expect(submit.hasAttribute('aria-busy')).toBe(false);
    expect(submit.hasAttribute('aria-disabled')).toBe(false);
    submit.click();
    expect(held.submits).toBe(1);
  });

  it('shows what it is waiting for, in the room it already has (TM-042)', async () => {
    const { button, held, settle } = await open();
    held.loading.set(true);
    await settle();
    expect(button.textContent?.trim()).toBe('Send');
    held.loadingLabel.set('Sending…');
    await settle();
    expect(button.querySelector('.button__pending')?.textContent).toBe('Sending…');
    // The hidden content stays in place, so the button does not shrink, but leaves the accessible name.
    expect(button.querySelector('.button__content--hidden')?.textContent?.trim()).toBe('Send');
    held.loading.set(false);
    await settle();
    expect(button.querySelector('.button__pending')).toBeNull();
    expect(button.querySelector('.button__content--hidden')).toBeNull();
  });

  it('says whether it is pressed or expanded only when it is a toggle or a trigger (TM-042)', async () => {
    const { button, held, settle } = await open();
    expect(button.hasAttribute('aria-pressed')).toBe(false);
    expect(button.hasAttribute('aria-expanded')).toBe(false);
    for (const value of [true, false]) {
      held.pressed.set(value);
      held.expanded.set(value);
      await settle();
      expect(button.getAttribute('aria-pressed')).toBe(String(value));
      expect(button.getAttribute('aria-expanded')).toBe(String(value));
    }
  });
});
