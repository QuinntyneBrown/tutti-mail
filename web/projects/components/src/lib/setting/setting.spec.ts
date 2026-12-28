// Traces to: TM-012, TM-028, TM-040, TM-041, TM-042, TM-043, L2-008, L2-012, L2-044, L2-046, L2-047, L2-048, L2-052
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Button } from '../button/button';
import { FormField } from '../form-field/form-field';
import { Icon } from '../icon/icon';
import { Select } from '../select/select';
import { SwitchControl } from '../switch/switch-control';
import { Setting, SettingIcon } from './setting';

@Component({
  imports: [ReactiveFormsModule, Button, FormField, Icon, Select, Setting, SettingIcon, SwitchControl],
  templateUrl: './setting.spec.html',
  styleUrl: './setting.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly switchDescription = signal('On this device');
  readonly switchChanged = signal(false);
  readonly changedWords = signal('Saved');
  readonly delayChanged = signal(false);
  readonly delayRequired = signal(false);
  readonly zoneError = signal('');
  readonly nestedChanged = signal(false);
  readonly actionChanged = signal(false);
  readonly bareChanged = signal(false);
  readonly canSignOut = signal(true);
  readonly notificationsOn = signal(false);
  readonly notificationsSaved = signal(false);

  readonly alerts = new FormControl(false, { nonNullable: true });
  readonly delay = new FormControl(10, { nonNullable: true });
  readonly zone = new FormControl('America/Toronto', { nonNullable: true });

  edited = 0;
  asked = 0;
  allowPermission = false;

  askNotifications(): void {
    this.asked += 1;
    if (this.allowPermission) {
      this.notificationsOn.set(!this.notificationsOn());
      this.notificationsSaved.set(true);
    }
  }
}

async function open() {
  const fixture = TestBed.createComponent(Host);
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  await fixture.whenStable();
  const get = <E extends HTMLElement = HTMLElement>(id: string) => root.querySelector<E>(`#${id}`)!;
  const described = (element: Element) =>
    (element.getAttribute('aria-describedby')?.split(' ').filter(Boolean) ?? []).map((id) =>
      document.getElementById(id)!.textContent!.trim(),
    );
  return {
    held: fixture.componentInstance,
    get,
    described,
    settle: async () => {
      await new Promise((done) => setTimeout(done));
      await fixture.whenStable();
    },
  };
}

describe('Setting', () => {
  afterEach(() => document.body.replaceChildren());

  it('names and describes a switch from the setting name and explanation, keeping its accessible name constant across toggles (TM-041, TM-042, L2-008, L2-048)', async () => {
    const { get, described, held, settle } = await open();
    const row = get('switch-row');
    const name = row.querySelector<HTMLLabelElement>('label.setting__name')!;
    const explanation = row.querySelector<HTMLElement>('.setting__description')!;
    const button = get<HTMLButtonElement>('desktop-alerts');

    expect(row.classList).toContain('setting');
    expect(name).not.toBeNull();
    expect(name.textContent!.trim()).toBe('Desktop alerts');
    expect(name.htmlFor).toBe('desktop-alerts');
    expect(name.control).toBe(button);
    expect(explanation.closest('label')).toBeNull();

    expect(button.getAttribute('role')).toBe('switch');
    expect(button.getAttribute('aria-checked')).toBe('false');
    expect(button.getAttribute('aria-labelledby')).toBe(name.id);
    expect(described(button)).toEqual(['On this device']);

    name.click();
    await settle();
    expect(button.getAttribute('aria-checked')).toBe('true');
    expect(held.alerts.value).toBe(true);
    expect(name.textContent!.trim()).toBe('Desktop alerts');
    expect(button.getAttribute('aria-labelledby')).toBe(name.id);

    explanation.click();
    await settle();
    expect(button.getAttribute('aria-checked')).toBe('true');

    held.alerts.disable();
    await settle();
    expect(button.disabled).toBe(true);
    expect(row.classList).toContain('setting--disabled');
  });

  it('labels and describes a direct select from the setting text and works with Angular forms and required (TM-028, TM-041, L2-008, L2-044, L2-047)', async () => {
    const { get, described, held, settle } = await open();
    const row = get('direct-select-row');
    const name = row.querySelector<HTMLLabelElement>('label.setting__name')!;
    const select = get<HTMLSelectElement>('undo-delay');

    expect(name).not.toBeNull();
    expect(name.htmlFor).toBe('undo-delay');
    expect(name.control).toBe(select);
    expect(name.textContent!.trim()).toBe('Time to undo a send');
    expect(described(select)).toEqual(['Mail waits this long on M5 before delivery.']);
    expect(select.options[select.selectedIndex]?.text).toBe('10 seconds');

    select.selectedIndex = 2;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
    expect(held.delay.value).toBe(30);

    held.delayRequired.set(true);
    await settle();
    expect(select.required).toBe(true);
    expect(name.textContent!.trim()).toBe('Time to undo a send (required)');

    held.delay.disable();
    await settle();
    expect(select.disabled).toBe(true);
    expect(row.classList).toContain('setting--disabled');
  });

  it('keeps a nested form field’s own label without double-labelling its select (TM-040, TM-042, L2-046, L2-048)', async () => {
    const { get } = await open();
    const row = get('nested-select-row');
    const settingName = row.querySelector<HTMLElement>('.setting__name')!;
    const labels = row.querySelectorAll('label');
    const select = get<HTMLSelectElement>('nested-zone');

    expect(settingName.tagName).toBe('B');
    expect(settingName.textContent!.trim()).toBe('Preferences');
    expect(labels).toHaveLength(1);
    expect(labels[0].textContent!.trim()).toBe('Time zone');
    expect(labels[0].control).toBe(select);
  });

  it('preserves an action button’s accessible name while linking the setting name and explanation as context (TM-040, TM-041, TM-042, L2-048)', async () => {
    const { get, described, held } = await open();
    const row = get('action-row');
    const settingName = row.querySelector<HTMLElement>('.setting__name')!;
    const edit = get<HTMLButtonElement>('edit-preferences');

    expect(settingName.tagName).toBe('B');
    expect(row.querySelector('label')).toBeNull();
    expect(edit.textContent!.trim()).toBe('Edit');
    expect(edit.hasAttribute('aria-labelledby')).toBe(false);
    expect(described(edit)).toEqual(['Preferences', 'On this device']);

    edit.click();
    expect(held.edited).toBe(1);

    const iconAction = get<HTMLButtonElement>('edit-signature');
    expect(iconAction.getAttribute('aria-label')).toBe('Edit signature');
    expect(described(iconAction)).toEqual(['Opens the account form.', 'Signature', 'Added under new messages.']);
  });

  it('announces the changed state from an in-place polite status region while preserving focus on the saved control (TM-041, TM-042, L2-008, L2-047, L2-048)', async () => {
    const { get, described, held, settle } = await open();
    const row = get('switch-row');
    const region = row.querySelector<HTMLElement>('.setting__description')!;
    const sw = get<HTMLButtonElement>('desktop-alerts');

    expect(region.getAttribute('role')).toBe('status');
    expect(region.classList).toContain('inline-message--hint');

    sw.focus();
    held.alerts.setValue(true);
    held.switchChanged.set(true);
    await settle();

    expect(document.activeElement).toBe(sw);
    expect(row.classList).toContain('setting--changed');
    expect(row.querySelector('.setting__description')).toBe(region);
    expect(region.getAttribute('role')).toBe('status');
    expect(region.classList).toContain('inline-message--success');
    expect(region.textContent!.trim()).toBe('Saved');
    expect(described(sw)).toEqual(['Saved']);

    held.changedWords.set('Saved on M5');
    await settle();
    expect(described(sw)).toEqual(['Saved on M5']);
    expect(document.activeElement).toBe(sw);

    const edit = get<HTMLButtonElement>('edit-preferences');
    edit.focus();
    held.actionChanged.set(true);
    await settle();
    expect(document.activeElement).toBe(edit);
    expect(described(edit)).toEqual(['Preferences', 'Saved']);
  });

  it('marks a direct control invalid and announces its error in place of the explanation without losing its value (TM-042, L2-008, L2-047, L2-048)', async () => {
    const { get, described, held, settle } = await open();
    const row = get('zone-direct-row');
    const region = row.querySelector<HTMLElement>('.setting__description')!;
    const select = get<HTMLSelectElement>('direct-zone');

    expect(select.hasAttribute('aria-invalid')).toBe(false);
    expect(described(select)).toEqual(['Used by before: and after: in search.']);

    select.focus();
    held.zoneError.set('Choose a time zone.');
    await settle();

    expect(document.activeElement).toBe(select);
    expect(row.classList).toContain('setting--invalid');
    expect(select.getAttribute('aria-invalid')).toBe('true');
    expect(region.getAttribute('role')).toBe('status');
    expect(region.classList).toContain('inline-message--error');
    expect(described(select)).toEqual(['Choose a time zone.']);
    expect(held.zone.value).toBe('America/Toronto');

    held.zoneError.set('');
    await settle();
    expect(row.classList).not.toContain('setting--invalid');
    expect(select.hasAttribute('aria-invalid')).toBe(false);
    expect(described(select)).toEqual(['Used by before: and after: in search.']);
  });

  it('keeps an empty status region mounted without linking aria-describedby until changed words arrive (TM-041, TM-042, L2-048)', async () => {
    const { get, described, held, settle } = await open();
    const row = get('bare-row');
    const region = row.querySelector<HTMLElement>('.setting__description')!;
    const sw = get<HTMLButtonElement>('bare-shortcuts');

    expect(region.isConnected).toBe(true);
    expect(region.getAttribute('role')).toBe('status');
    expect(region.classList).toContain('setting__description--empty');
    expect(sw.hasAttribute('aria-describedby')).toBe(false);

    held.bareChanged.set(true);
    await settle();
    expect(region.classList).not.toContain('setting__description--empty');
    expect(described(sw)).toEqual(['Saved']);
  });

  it('places the name and explanation before the control in DOM order and adds no extra tab stops (TM-041, L2-048)', async () => {
    const { get } = await open();
    for (const [rowId, controlId] of [
      ['switch-row', 'desktop-alerts'],
      ['direct-select-row', 'undo-delay'],
      ['nested-select-row', 'nested-zone'],
      ['action-row', 'edit-preferences'],
    ] as const) {
      const row = get(rowId);
      const text = row.querySelector<HTMLElement>('.setting__text')!;
      const name = row.querySelector<HTMLElement>('.setting__name')!;
      const explanation = row.querySelector<HTMLElement>('.setting__description')!;
      const control = get(controlId);

      expect(row.hasAttribute('tabindex')).toBe(false);
      expect(text.hasAttribute('tabindex')).toBe(false);
      expect(name.hasAttribute('tabindex')).toBe(false);
      expect(explanation.hasAttribute('tabindex')).toBe(false);
      expect(name.compareDocumentPosition(explanation) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(text.compareDocumentPosition(control) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  it('supports [tmSetting] on list items with a leading [tmSettingIcon] before the text and optional trailing action (TM-012, TM-040, L2-012, L2-046)', async () => {
    const { get, described, held, settle } = await open();
    const current = get('current-device');
    const other = get('other-device');
    const icon = other.querySelector<HTMLElement>('.setting__icon')!;
    const text = other.querySelector<HTMLElement>('.setting__text')!;
    const signOut = get<HTMLButtonElement>('sign-out-phone');

    expect(current.tagName).toBe('LI');
    expect(current.hasAttribute('role')).toBe(false);
    expect(current.classList).toContain('setting');
    expect(icon.compareDocumentPosition(text) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(text.compareDocumentPosition(signOut) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(described(signOut)).toEqual(['Phone', 'Seen 2 hours ago']);

    held.canSignOut.set(false);
    await settle();
    expect(other.querySelector('button')).toBeNull();
  });

  it('leaves a gated notification switch off and unsaved until permission is granted, preserving focus (TM-043, L2-052)', async () => {
    const { get, described, held, settle } = await open();
    const button = get<HTMLButtonElement>('mail-notifications');

    button.focus();
    button.click();
    await settle();
    expect(held.asked).toBe(1);
    expect(button.getAttribute('aria-checked')).toBe('false');
    expect(described(button)).toEqual(['Your browser asks for permission when you turn this on.']);
    expect(document.activeElement).toBe(button);

    held.allowPermission = true;
    button.click();
    await settle();
    expect(held.asked).toBe(2);
    expect(button.getAttribute('aria-checked')).toBe('true');
    expect(described(button)).toEqual(['Saved']);
    expect(document.activeElement).toBe(button);
  });
});
