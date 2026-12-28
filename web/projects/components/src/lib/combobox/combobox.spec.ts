import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Combobox, type ComboboxValue, type ComboboxVariant } from '../../public-api';
import { press } from '../../testing/testing';

@Component({
  imports: [Combobox, ReactiveFormsModule],
  templateUrl: './combobox.spec.html',
  styleUrl: './combobox.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly names = ['Sam Okafor', 'Search for Sam', 'Avery'];
  readonly variant = signal<ComboboxVariant>('single');
  readonly loading = signal(false);
  readonly queries: string[] = [];
  readonly control = new FormControl<ComboboxValue>(null);
}

async function setup(variant: ComboboxVariant = 'single') {
  const fixture = TestBed.createComponent(Host);
  const host = fixture.componentInstance;
  host.variant.set(variant);
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  const settle = () => fixture.whenStable();
  await settle();
  const box = root.querySelector('input')!;
  const options = () => [...root.querySelectorAll('[role=option]')];
  const active = () => box.getAttribute('aria-activedescendant');
  box.focus();
  await settle();
  async function type(text: string) {
    box.value = text;
    box.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
  }
  return { host, root, box, options, active, type, settle, control: host.control };
}

describe('Combobox', () => {
  it('TM-041 L2-039 names the list, cycles matching results and accepts without moving focus', async () => {
    const { box, options, active, type, settle, control } = await setup();
    expect(box.labels![0].textContent).toContain('To');
    expect(box.getAttribute('role')).toBe('combobox');
    expect(document.getElementById(box.getAttribute('aria-controls')!)?.getAttribute('role')).toBe('listbox');
    await type('sAm');
    expect(options()).toHaveLength(2);
    expect(active()).toBe(options()[0].id);
    expect(press(box, 'ArrowUp')).toBe(false);
    await settle();
    expect(active()).toBe(options()[1].id);
    expect(options()[1].getAttribute('aria-selected')).toBe('true');
    press(box, 'ArrowDown');
    expect(press(box, 'Enter')).toBe(false);
    await settle();
    expect(control.value).toBe('Sam Okafor');
    expect(box.value).toBe('Sam Okafor');
    expect(active()).toBeNull();
    expect(document.activeElement).toBe(box);
  });

  it('L2-048 preserves edits on Escape and leaves composition, Tab and closed Enter alone', async () => {
    const { box, type, settle, active } = await setup();
    await type('Sa');
    expect(press(box, 'Enter', { isComposing: true })).toBe(true);
    expect(press(box, 'Tab')).toBe(true);
    expect(press(box, 'Escape')).toBe(false);
    await settle();
    expect(box.value).toBe('Sa');
    expect(box.getAttribute('aria-expanded')).toBe('false');
    expect(press(box, 'Enter')).toBe(true);
    expect(press(box, 'Escape')).toBe(true);
    press(box, 'ArrowDown');
    await settle();
    expect(active()).toBeTruthy();
  });

  it('L2-042 adds only unselected recipients and removes by button or empty Backspace', async () => {
    const { box, root, options, type, settle, control } = await setup('multiple');
    control.setValue(['Avery']);
    await type('Sam');
    (options()[0] as HTMLElement).click();
    await settle();
    expect(control.value).toEqual(['Avery', 'Sam Okafor']);
    expect(box.value).toBe('');
    press(box, 'ArrowDown');
    await settle();
    expect(options().map(item => item.textContent?.trim())).toEqual(['Search for Sam']);
    press(box, 'Backspace');
    await settle();
    expect(control.value).toEqual(['Avery']);
    root.querySelector<HTMLButtonElement>('button[aria-label="Remove Avery"]')!.click();
    await settle();
    expect(control.value).toEqual([]);
    expect(document.activeElement).toBe(box);
  });

  it('TM-042 announces empty and busy states without a stale active descendant', async () => {
    const { box, host, root, active, type, settle, options } = await setup('async');
    host.loading.set(true);
    await type('alias');
    expect(host.queries).toEqual(['alias']);
    expect(box.disabled).toBe(false);
    expect(active()).toBeNull();
    expect(root.querySelector('[role=status]')?.textContent).toContain('Looking up');
    host.loading.set(false);
    await settle();
    expect(options()).toHaveLength(3);
    expect(active()).toBe(options()[0].id);
  });

  it('TM-040 reports no matches and resets the active result after editing', async () => {
    const { box, root, active, type, options } = await setup();
    await type('xyz');
    expect(root.querySelector('[role=status]')?.textContent).toContain('No matches');
    expect(active()).toBeNull();
    expect(press(box, 'Enter')).toBe(true);
    await type('av');
    expect(active()).toBe(options()[0].id);
  });

  it('L2-042 limits matching recipients to six after excluding selected names', async () => {
    const { host, control, type, options } = await setup('multiple');
    host.names.push(...Array.from({ length: 9 }, (_, i) => 'Person ' + i));
    control.setValue(['Person 0']);
    await type('Person');
    expect(options()).toHaveLength(6);
    expect(options()[0].textContent).toBe('Person 1');
  });

  it('TM-042 supports form writes, clearing a selection, blur, reset and disabled controls', async () => {
    const { box, control, type, settle } = await setup();
    control.setValue('Avery');
    await settle();
    expect(box.value).toBe('Avery');
    await type('Sa');
    expect(control.value).toBeNull();
    box.blur();
    await settle();
    expect(control.touched).toBe(true);
    expect(box.getAttribute('aria-expanded')).toBe('false');
    control.reset();
    control.disable();
    await settle();
    expect(box.value).toBe('');
    expect(box.disabled).toBe(true);
    expect(press(box, 'ArrowDown')).toBe(true);
  });
});
