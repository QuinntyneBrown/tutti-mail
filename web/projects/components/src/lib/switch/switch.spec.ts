// Traces to: TM-040, TM-041, TM-042, TM-043, L2-046, L2-047, L2-048, L2-052
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { press } from '../../testing/testing';
import { Switch } from './switch';
import type { SwitchLabelPosition } from './switch-context';
import { SwitchControl } from './switch-control';

@Component({
  imports: [Switch, SwitchControl, FormsModule, ReactiveFormsModule],
  templateUrl: './switch.spec.html',
  styleUrl: './switch.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly fieldsetDisabled = signal(false);
  readonly rightPosition = signal<SwitchLabelPosition>('right');
  readonly shortcutsHelp = signal('E archives, J and K move.');
  readonly soundDisabled = signal(false);
  readonly grouping = signal(false);
  readonly notificationsOn = signal(false);
  readonly alerts = new FormControl(false, { nonNullable: true });
  shortcuts = true;
  seen: boolean | null = null;
  submitted = 0;
  asked = 0;
  allowPermission = false;

  askNotifications(): void {
    this.asked += 1;
    if (this.allowPermission) {
      this.notificationsOn.set(!this.notificationsOn());
    }
  }
}

async function open() {
  const fixture = TestBed.createComponent(Host);
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  await fixture.whenStable();
  const get = <E extends HTMLElement = HTMLButtonElement>(id: string) => root.querySelector<E>(`#${id}`)!;
  const words = (button: HTMLButtonElement) =>
    (button.getAttribute('aria-describedby')?.split(' ') ?? []).map((id) =>
      document.getElementById(id)!.textContent!.trim(),
    );
  return {
    held: fixture.componentInstance,
    form: root.querySelector('form')!,
    get,
    words,
    settle: async () => {
      await new Promise((done) => setTimeout(done));
      await fixture.whenStable();
    },
  };
}

describe('Switch', () => {
  afterEach(() => document.body.replaceChildren());

  it('is a native button with role="switch" and aria-checked, keeping its accessible name constant across on and off (TM-041, TM-042, L2-048)', async () => {
    const { get, settle } = await open();
    const row = get<HTMLElement>('row-left');
    const label = row.querySelector<HTMLLabelElement>('.switch__label')!;
    const button = get('desktop-alerts');
    const thumb = button.querySelector<HTMLElement>('.switch-control__thumb')!;

    expect(button.type).toBe('button');
    expect(button.getAttribute('role')).toBe('switch');
    expect(button.getAttribute('aria-checked')).toBe('false');
    expect(button.classList).toContain('switch-control');
    expect(thumb).not.toBeNull();
    expect(thumb.getAttribute('aria-hidden')).toBe('true');

    expect(label).not.toBeNull();
    expect(label.textContent!.trim()).toBe('Desktop alerts');
    expect(label.htmlFor).toBe('desktop-alerts');
    expect(label.control).toBe(button);
    expect(button.getAttribute('aria-labelledby')).toBe(label.id);
    expect(button.hasAttribute('aria-label')).toBe(false);

    button.click();
    await settle();
    expect(button.getAttribute('aria-checked')).toBe('true');
    expect(button.classList).toContain('switch-control--on');
    expect(row.classList).toContain('switch--on');
    expect(label.textContent!.trim()).toBe('Desktop alerts');
    expect(button.getAttribute('aria-labelledby')).toBe(label.id);

    label.click();
    await settle();
    expect(button.getAttribute('aria-checked')).toBe('false');
    expect(button.classList).not.toContain('switch-control--on');
    expect(row.classList).not.toContain('switch--on');
    expect(label.textContent!.trim()).toBe('Desktop alerts');
  });

  it('places the label before the switch by default and after it for labelPosition="right", keeping DOM order aligned (TM-040, TM-042, L2-046)', async () => {
    const { get, held, settle } = await open();
    const leftRow = get<HTMLElement>('row-left');
    const rightRow = get<HTMLElement>('row-right');
    const grouping = get('grouping');

    expect(leftRow.classList).toContain('switch--label-left');
    expect([...leftRow.children].map((child) => child.tagName)).toEqual(['DIV', 'BUTTON']);

    expect(rightRow.classList).toContain('switch--label-right');
    expect([...rightRow.children].map((child) => child.tagName)).toEqual(['BUTTON', 'DIV']);

    grouping.focus();
    held.rightPosition.set('left');
    await settle();
    expect(rightRow.classList).toContain('switch--label-left');
    expect([...rightRow.children].map((child) => child.tagName)).toEqual(['DIV', 'BUTTON']);
    expect(document.activeElement).toBe(grouping);
  });

  it('keeps an id the page gave the switch, and generates unique ids when omitted (L2-048)', async () => {
    const { get } = await open();
    const explicit = get('desktop-alerts');
    const soundRow = get<HTMLElement>('row-disabled');
    const soundButton = soundRow.querySelector<HTMLButtonElement>('button[tmSwitch]')!;
    const soundLabel = soundRow.querySelector<HTMLLabelElement>('.switch__label')!;
    const generatedRow = get<HTMLElement>('row-generated');
    const generatedButton = generatedRow.querySelector<HTMLButtonElement>('button[tmSwitch]')!;
    const generatedLabel = generatedRow.querySelector<HTMLLabelElement>('.switch__label')!;

    expect(explicit.id).toBe('desktop-alerts');
    expect(soundButton.id).toMatch(/^tm-switch-control-\d+$/);
    expect(generatedButton.id).toMatch(/^tm-switch-control-\d+$/);
    expect(soundButton.id).not.toBe(generatedButton.id);
    expect(soundLabel.htmlFor).toBe(soundButton.id);
    expect(generatedLabel.htmlFor).toBe(generatedButton.id);
  });

  it('describes the setting with supporting text outside the label through aria-describedby, without adding a tab stop (TM-041, TM-042, L2-048)', async () => {
    const { get, words, held, settle } = await open();
    const descRow = get<HTMLElement>('row-desc');
    const shortcuts = get('shortcuts');
    const alerts = get('desktop-alerts');
    const explanation = descRow.querySelector<HTMLElement>('.switch__description')!;

    expect(explanation).not.toBeNull();
    expect(explanation.closest('label')).toBeNull();
    expect(explanation.hasAttribute('tabindex')).toBe(false);
    expect(words(shortcuts)).toEqual(['E archives, J and K move.']);
    expect(words(alerts)).toEqual(['On this device.']);

    held.shortcutsHelp.set('');
    await settle();
    expect(descRow.querySelector('.switch__description')).toBeNull();
    expect(shortcuts.hasAttribute('aria-describedby')).toBe(false);
  });

  it('leaves Space, Enter, Tab and Shift+Tab to the native button without intercepting keys or submitting a form (TM-041, L2-046, L2-048)', async () => {
    const { get, held, settle } = await open();
    const alerts = get('desktop-alerts');

    expect(press(alerts, ' ')).toBe(true);
    expect(press(alerts, 'Enter')).toBe(true);
    expect(press(alerts, 'Tab')).toBe(true);
    expect(press(alerts, 'Tab', { shiftKey: true })).toBe(true);
    expect(alerts.hasAttribute('tabindex')).toBe(false);

    alerts.click();
    await settle();
    expect(held.submitted).toBe(0);
  });

  it('toggles two-way [(checked)] bindings, follows host changes, and toggles uncontrolled switches starting off or on (TM-042, L2-047)', async () => {
    const { get, held, settle } = await open();
    const grouping = get('grouping');
    const startedOn = get('uncontrolled-on');
    const bare = get('bare-switch');

    expect(grouping.getAttribute('aria-checked')).toBe('false');
    grouping.click();
    await settle();
    expect(held.grouping()).toBe(true);
    expect(grouping.getAttribute('aria-checked')).toBe('true');

    held.grouping.set(false);
    await settle();
    expect(grouping.getAttribute('aria-checked')).toBe('false');

    expect(startedOn.getAttribute('aria-checked')).toBe('true');
    startedOn.click();
    await settle();
    expect(startedOn.getAttribute('aria-checked')).toBe('false');

    expect(bare.getAttribute('aria-checked')).toBe('false');
    bare.click();
    await settle();
    expect(bare.getAttribute('aria-checked')).toBe('true');
  });

  it('leaves the switch off when the host prevents a toggle until notification permission is granted (TM-043, L2-052)', async () => {
    const { get, held, settle } = await open();
    const row = get<HTMLElement>('row-permission');
    const label = row.querySelector<HTMLLabelElement>('.switch__label')!;
    const button = get('permission-switch');

    button.click();
    await settle();
    expect(held.asked).toBe(1);
    expect(button.getAttribute('aria-checked')).toBe('false');
    expect(button.classList).not.toContain('switch-control--on');

    label.click();
    await settle();
    expect(held.asked).toBe(2);
    expect(button.getAttribute('aria-checked')).toBe('false');

    held.allowPermission = true;
    button.click();
    await settle();
    expect(held.asked).toBe(3);
    expect(button.getAttribute('aria-checked')).toBe('true');
    expect(button.classList).toContain('switch-control--on');
  });

  it('works with Angular reactive and template-driven forms, marks touched on blur, and restores defaults on reset (L2-047)', async () => {
    const { form, get, held, settle } = await open();
    const alerts = get('desktop-alerts');
    const shortcuts = get('shortcuts');
    const startedOn = get('uncontrolled-on');

    expect(alerts.getAttribute('aria-checked')).toBe('false');
    expect(shortcuts.getAttribute('aria-checked')).toBe('true');
    expect(held.alerts.touched).toBe(false);

    alerts.click();
    shortcuts.click();
    startedOn.click();
    alerts.dispatchEvent(new FocusEvent('blur'));
    await settle();

    expect(held.alerts.value).toBe(true);
    expect(held.seen).toBe(true);
    expect(held.alerts.dirty).toBe(true);
    expect(held.alerts.touched).toBe(true);
    expect(held.shortcuts).toBe(false);
    expect(shortcuts.getAttribute('aria-checked')).toBe('false');
    expect(startedOn.getAttribute('aria-checked')).toBe('false');

    held.alerts.setValue(false);
    await settle();
    expect(alerts.getAttribute('aria-checked')).toBe('false');

    alerts.click();
    await settle();
    expect(alerts.getAttribute('aria-checked')).toBe('true');

    held.alerts.reset();
    form.reset();
    await settle();
    expect(alerts.getAttribute('aria-checked')).toBe('false');
    expect(startedOn.getAttribute('aria-checked')).toBe('true');
  });

  it('dims and blocks interaction when disabled directly, through Angular forms, or by an enclosing fieldset (TM-041, L2-047, L2-052)', async () => {
    const { get, held, settle } = await open();
    const leftRow = get<HTMLElement>('row-left');
    const alerts = get('desktop-alerts');
    const soundRow = get<HTMLElement>('row-disabled');
    const sound = soundRow.querySelector<HTMLButtonElement>('button[tmSwitch]')!;
    const rightRow = get<HTMLElement>('row-right');
    const grouping = get('grouping');

    held.alerts.disable();
    held.soundDisabled.set(true);
    await settle();

    expect(alerts.disabled).toBe(true);
    expect(leftRow.classList).toContain('switch--disabled');
    expect(sound.disabled).toBe(true);
    expect(soundRow.classList).toContain('switch--disabled');

    alerts.click();
    sound.click();
    await settle();
    expect(alerts.getAttribute('aria-checked')).toBe('false');
    expect(sound.getAttribute('aria-checked')).toBe('false');
    expect(held.seen).toBeNull();

    held.fieldsetDisabled.set(true);
    await settle();
    expect(rightRow.classList).toContain('switch--disabled');
    grouping.click();
    await settle();
    expect(grouping.getAttribute('aria-checked')).toBe('false');

    held.fieldsetDisabled.set(false);
    held.alerts.enable();
    held.soundDisabled.set(false);
    await settle();
    expect(leftRow.classList).not.toContain('switch--disabled');
    expect(soundRow.classList).not.toContain('switch--disabled');
    expect(rightRow.classList).not.toContain('switch--disabled');
    grouping.click();
    await settle();
    expect(grouping.getAttribute('aria-checked')).toBe('true');
  });

  it('allows a standalone switch button with its own accessible name outside tm-switch (TM-041, TM-042)', async () => {
    const { get, settle } = await open();
    const bare = get('bare-switch');

    expect(bare.getAttribute('aria-label')).toBe('Compact density');
    expect(bare.hasAttribute('aria-labelledby')).toBe(false);
    expect(bare.getAttribute('role')).toBe('switch');
    expect(bare.getAttribute('aria-checked')).toBe('false');
    expect(bare.closest('tm-switch')).toBeNull();

    bare.click();
    await settle();
    expect(bare.getAttribute('aria-checked')).toBe('true');
  });
});
