// Traces to: TM-014, TM-041, TM-042, L2-014, L2-047, L2-048
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { press } from '../../testing/testing';
import { Checkbox } from './checkbox';
import { CheckboxControl } from './checkbox-control';
import { CheckboxGroup } from './checkbox-group';

@Component({
  imports: [Checkbox, CheckboxControl, CheckboxGroup, FormsModule, ReactiveFormsModule],
  templateUrl: './checkbox.spec.html',
  styleUrl: './checkbox.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly help = signal('Each program gets only the access it needs.');
  readonly groupError = signal('');
  readonly groupDisabled = signal(false);
  readonly readHelp = signal('Includes attachments.');
  readonly organiseOff = signal(false);
  readonly singleError = signal('');
  readonly mixed = signal(true);
  readonly some = signal(false);
  readonly bareInvalid = signal(false);
  readonly read = new FormControl(false, { nonNullable: true });
  readonly send = new FormControl(false, { nonNullable: true });
  organise = false;
  seen: boolean | null = null;
}

async function open() {
  const fixture = TestBed.createComponent(Host);
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  await fixture.whenStable();
  const group = root.querySelector('fieldset')!;
  const items = [...root.querySelectorAll<HTMLElement>('tm-checkbox')];
  const [read, send, organise, all, bare] = root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
  const words = (input: HTMLInputElement) =>
    (input.getAttribute('aria-describedby')?.split(' ') ?? []).map((id) =>
      document.getElementById(id)!.textContent!.trim(),
    );
  return {
    held: fixture.componentInstance,
    form: root.querySelector('form')!,
    group,
    legend: group.querySelector('legend')!,
    groupMessage: group.querySelector<HTMLElement>('.checkbox-group__message')!,
    items,
    labels: items.map((item) => item.querySelector('label')!),
    read,
    send,
    organise,
    all,
    allMessage: items[3].querySelector<HTMLElement>('.checkbox__message')!,
    bare,
    words,
    settle: async () => {
      await new Promise((done) => setTimeout(done));
      await fixture.whenStable();
    },
  };
}

function toggle(input: HTMLInputElement) {
  input.click();
}

describe('Checkbox', () => {
  afterEach(() => document.body.replaceChildren());

  it('is a native checkbox named by its permission label inside a native fieldset named by its legend (TM-014, TM-041, L2-048)', async () => {
    const { group, legend, read, send, organise, all, labels } = await open();
    expect(group.classList).toContain('checkbox-group');
    expect(group.firstElementChild).toBe(legend);
    expect(legend.textContent!.trim()).toBe('Mail access');
    for (const [index, box] of [read, send, organise, all].entries()) {
      expect(box.type).toBe('checkbox');
      expect(box.classList).toContain('checkbox-control');
      expect(box.id).toBeTruthy();
      expect(labels[index].htmlFor).toBe(box.id);
      expect(labels[index].control).toBe(box);
    }
    expect(labels.map((label) => label.textContent!.trim())).toEqual([
      'Read mail',
      'Send mail',
      'Organise',
      'All folders',
    ]);
    expect(new Set([read.id, send.id, organise.id, all.id]).size).toBe(4);
  });

  it('keeps an id the page gave a permission, for an error summary link to focus (L2-014, L2-048)', async () => {
    const { read, labels } = await open();
    expect(read.id).toBe('access-read');
    expect(labels[0].htmlFor).toBe('access-read');
  });

  it('changes one permission independently without preselecting write access or touching siblings (TM-014, L2-014)', async () => {
    const { read, send, organise, held, settle } = await open();
    expect([read.checked, send.checked, organise.checked]).toEqual([false, false, false]);
    toggle(read);
    await settle();
    expect([read.checked, send.checked, organise.checked]).toEqual([true, false, false]);
    expect([held.read.value, held.send.value, held.organise]).toEqual([true, false, false]);
    expect(held.seen).toBe(true);
  });

  it('describes a permission with its explanation outside the label, without adding a tab stop (TM-041, TM-042, L2-048)', async () => {
    const { send, organise, items, words, held, settle } = await open();
    const explanation = items[1].querySelector<HTMLElement>('.checkbox__description')!;
    expect(explanation.closest('label')).toBeNull();
    expect(explanation.hasAttribute('tabindex')).toBe(false);
    expect(words(send)).toEqual(['Send mail as this account.', 'Each program gets only the access it needs.']);
    expect(words(organise)).toEqual(['Each program gets only the access it needs.']);
    held.readHelp.set('');
    held.help.set('');
    await settle();
    expect(items[0].querySelector('.checkbox__description')).toBeNull();
    expect(organise.hasAttribute('aria-describedby')).toBe(false);
  });

  it('keeps the page’s own description of a checkbox before its explanation and group message (L2-048)', async () => {
    const { read, words } = await open();
    expect(words(read)).toEqual([
      'For one app only.',
      'Includes attachments.',
      'Each program gets only the access it needs.',
    ]);
  });

  it('puts the native checkbox in the mixed state for indeterminate, and clears mixed when toggled (TM-041, L2-047)', async () => {
    const { all, bare, held, settle } = await open();
    expect(all.indeterminate).toBe(true);
    expect(all.checked).toBe(false);
    expect(bare.indeterminate).toBe(true);

    toggle(all);
    await settle();
    expect(all.indeterminate).toBe(false);
    expect(all.checked).toBe(true);
    expect(held.mixed()).toBe(false);

    held.mixed.set(true);
    await settle();
    expect(all.indeterminate).toBe(true);

    toggle(bare);
    await settle();
    expect(bare.indeterminate).toBe(false);
    expect(bare.checked).toBe(true);
  });

  it('marks the permissions invalid and announces the group error in place of help, keeping chosen access (L2-014, L2-047, L2-048)', async () => {
    const { group, groupMessage, read, send, organise, words, held, settle } = await open();
    toggle(read);
    held.groupError.set('Select a permission.');
    await settle();

    expect(group.classList).toContain('checkbox-group--invalid');
    expect(groupMessage.getAttribute('role')).toBe('status');
    expect(groupMessage.classList).toContain('inline-message--error');
    for (const box of [read, send, organise]) {
      expect(box.getAttribute('aria-invalid')).toBe('true');
    }
    expect(words(send)).toEqual(['Send mail as this account.', 'Select a permission.']);
    expect(read.checked).toBe(true);

    held.groupError.set('');
    await settle();
    expect(group.classList).not.toContain('checkbox-group--invalid');
    expect(groupMessage.classList).toContain('inline-message--hint');
    for (const box of [read, send, organise]) {
      expect(box.hasAttribute('aria-invalid')).toBe(false);
    }
  });

  it('marks a standalone checkbox invalid with its own error or invalid input, keeping the status region ready (L2-047, L2-048)', async () => {
    const { all, allMessage, bare, words, held, settle } = await open();
    expect(allMessage.isConnected).toBe(true);
    expect(all.hasAttribute('aria-invalid')).toBe(false);
    expect(words(all)).toEqual(['Includes attachments.']);

    held.singleError.set('Select a permission.');
    held.bareInvalid.set(true);
    await settle();
    expect(all.getAttribute('aria-invalid')).toBe('true');
    expect(allMessage.getAttribute('role')).toBe('status');
    expect(allMessage.classList).toContain('inline-message--error');
    expect(words(all)).toEqual(['Includes attachments.', 'Select a permission.']);
    expect(bare.getAttribute('aria-invalid')).toBe('true');
  });

  it('works with Angular reactive and template-driven forms, and restores defaults on reset (L2-047)', async () => {
    const { form, read, organise, bare, held, settle } = await open();
    held.read.setValue(true);
    toggle(organise);
    toggle(bare);
    await settle();
    expect(read.checked).toBe(true);
    expect(held.organise).toBe(true);
    expect(bare.indeterminate).toBe(false);

    held.read.reset();
    form.reset();
    await settle();
    expect(read.checked).toBe(false);
    expect(bare.checked).toBe(false);
    expect(bare.indeterminate).toBe(true);
  });

  it('dims and disables one permission or a whole fieldset, including through Angular forms (TM-041, L2-047)', async () => {
    const { send, organise, items, held, settle } = await open();
    held.send.disable();
    held.organiseOff.set(true);
    await settle();
    expect(send.disabled).toBe(true);
    expect(items[1].classList).toContain('checkbox--disabled');
    expect( items[2].classList ).toContain('checkbox--disabled');

    held.groupDisabled.set(true);
    await settle();
    expect(items[0].classList).toContain('checkbox--disabled');
  });

  it('leaves Space, Tab and Shift+Tab to the browser without intercepting keys (TM-041, L2-048)', async () => {
    const { read } = await open();
    expect(press(read, ' ')).toBe(true);
    expect(press(read, 'Tab')).toBe(true);
    expect(press(read, 'Tab', { shiftKey: true })).toBe(true);
    expect(read.hasAttribute('tabindex')).toBe(false);
  });

  it('allows a bare native checkbox with its own accessible name outside a wrapper (TM-041, TM-042)', async () => {
    const { bare } = await open();
    expect(bare.getAttribute('aria-label')).toBe('Select Sam');
    expect(bare.classList).toContain('checkbox-control');
    expect(bare.closest('tm-checkbox')).toBeNull();
  });
});
