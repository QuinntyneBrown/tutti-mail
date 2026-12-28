// Traces to: TM-040, TM-041, TM-042, L2-008, L2-046, L2-047, L2-048
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { press } from '../../testing/testing';
import { Radio } from './radio';
import type { RadioGroupVariant } from './radio-context';
import { RadioControl } from './radio-control';
import { RadioGroup } from './radio-group';

@Component({
  imports: [Radio, RadioControl, RadioGroup, FormsModule, ReactiveFormsModule],
  templateUrl: './radio-group.spec.html',
  styleUrl: './radio-group.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly variant = signal<RadioGroupVariant>('vertical');
  readonly help = signal('Choose one appearance for this device.');
  readonly groupError = signal('');
  readonly groupDisabled = signal(false);
  readonly systemHelp = signal('Follows this device.');
  readonly plainDarkOff = signal(false);
  readonly singleError = signal('');
  readonly bareInvalid = signal(false);
  readonly appearance = new FormControl<'system' | 'light' | 'dark'>('light', { nonNullable: true });
  readonly density = new FormControl<'comfortable' | 'compact'>('comfortable', { nonNullable: true });
  readonly mailSettings = new FormGroup({
    delay: new FormControl('10', { nonNullable: true }),
  });
  grouping: 'threads' | 'messages' = 'threads';
  seen: boolean | null = null;
}

async function open() {
  const fixture = TestBed.createComponent(Host);
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  await fixture.whenStable();
  const [appearanceGroup, densityGroup, delayGroup, groupingGroup, plainGroup] =
    root.querySelectorAll<HTMLFieldSetElement>('fieldset');
  const appearanceItems = [...appearanceGroup.querySelectorAll<HTMLElement>('tm-radio')];
  const densityItems = [...densityGroup.querySelectorAll<HTMLElement>('tm-radio')];
  const plainItems = [...plainGroup.querySelectorAll<HTMLElement>('tm-radio')];
  const standaloneItem = root.querySelector<HTMLElement>('form > tm-radio')!;
  const [system, light, dark] = appearanceGroup.querySelectorAll<HTMLInputElement>('input[type="radio"]');
  const [comfortable, compact] = densityGroup.querySelectorAll<HTMLInputElement>('input[type="radio"]');
  const [ten, thirty] = delayGroup.querySelectorAll<HTMLInputElement>('input[type="radio"]');
  const [threads, messages] = groupingGroup.querySelectorAll<HTMLInputElement>('input[type="radio"]');
  const [plainLight, plainDark] = plainGroup.querySelectorAll<HTMLInputElement>('input[type="radio"]');
  const standalone = standaloneItem.querySelector<HTMLInputElement>('input[type="radio"]')!;
  const bare = root.querySelector<HTMLInputElement>('form > input[type="radio"]')!;
  const words = (input: HTMLInputElement) =>
    (input.getAttribute('aria-describedby')?.split(' ') ?? []).map((id) =>
      document.getElementById(id)!.textContent!.trim(),
    );
  return {
    held: fixture.componentInstance,
    form: root.querySelector('form')!,
    appearanceGroup,
    densityGroup,
    delayGroup,
    groupingGroup,
    plainGroup,
    legend: appearanceGroup.querySelector('legend')!,
    groupMessage: appearanceGroup.querySelector<HTMLElement>('.radio-group__message')!,
    appearanceItems,
    densityItems,
    plainItems,
    standaloneItem,
    standalone,
    standaloneMessage: standaloneItem.querySelector<HTMLElement>('.radio__message')!,
    labels: appearanceItems.map((item) => item.querySelector('label')!),
    system,
    light,
    dark,
    comfortable,
    compact,
    ten,
    thirty,
    threads,
    messages,
    plainLight,
    plainDark,
    bare,
    words,
    settle: async () => {
      await new Promise((done) => setTimeout(done));
      await fixture.whenStable();
    },
  };
}

function choose(input: HTMLInputElement) {
  input.click();
}

describe('RadioGroup', () => {
  afterEach(() => document.body.replaceChildren());

  it('is a native fieldset named by its legend with native radio inputs named by their option labels (TM-040, TM-041, L2-008, L2-048)', async () => {
    const { appearanceGroup, legend, system, light, dark, labels } = await open();
    expect(appearanceGroup.classList).toContain('radio-group');
    expect(appearanceGroup.firstElementChild).toBe(legend);
    expect(legend.textContent!.trim()).toBe('Appearance');
    for (const [index, radio] of [system, light, dark].entries()) {
      expect(radio.type).toBe('radio');
      expect(radio.classList).toContain('radio-control');
      expect(radio.id).toBeTruthy();
      expect(labels[index].htmlFor).toBe(radio.id);
      expect(labels[index].control).toBe(radio);
    }
    expect(labels.map((label) => label.textContent!.trim())).toEqual(['System', 'Light', 'Dark']);
    expect(new Set([system.id, light.id, dark.id]).size).toBe(3);
  });

  it('keeps an explicit id on an option input, for an error summary link to focus (L2-048)', async () => {
    const { system, labels } = await open();
    expect(system.id).toBe('appearance-system');
    expect(labels[0].htmlFor).toBe('appearance-system');
  });

  it('gives options in a group one shared non-empty DOM name so they stay mutually exclusive and distinct from sibling groups (TM-040, TM-041, L2-008, L2-048)', async () => {
    const {
      system,
      light,
      dark,
      comfortable,
      compact,
      ten,
      thirty,
      threads,
      messages,
      plainLight,
      plainDark,
      held,
      settle,
    } = await open();

    expect(system.name).toBeTruthy();
    expect(light.name).toBe(system.name);
    expect(dark.name).toBe(system.name);
    expect(comfortable.name).toBeTruthy();
    expect(comfortable.name).toBe(compact.name);
    expect(comfortable.name).not.toBe(system.name);
    expect(ten.name).toBe('delay');
    expect(thirty.name).toBe('delay');
    expect(threads.name).toBe('grouping');
    expect(messages.name).toBe('grouping');
    expect(plainLight.name).toBeTruthy();
    expect(plainLight.name).toBe(plainDark.name);

    expect([system.checked, light.checked, dark.checked]).toEqual([false, true, false]);
    expect([comfortable.checked, compact.checked]).toEqual([true, false]);

    choose(system);
    await settle();
    expect([system.checked, light.checked, dark.checked]).toEqual([true, false, false]);
    expect(held.appearance.value).toBe('system');
    expect(held.seen).toBe(true);
    expect([comfortable.checked, compact.checked]).toEqual([true, false]);

    choose(compact);
    await settle();
    expect([system.checked, light.checked, dark.checked]).toEqual([true, false, false]);
    expect([comfortable.checked, compact.checked]).toEqual([false, true]);
    expect(held.density.value).toBe('compact');

    choose(plainDark);
    await settle();
    expect([plainLight.checked, plainDark.checked]).toEqual([false, true]);
  });

  it('draws vertical, horizontal and cards variants and marks only the chosen card selected without adding tab stops (TM-040, TM-041, TM-042, L2-046, L2-047)', async () => {
    const { appearanceGroup, densityGroup, delayGroup, appearanceItems, densityItems, comfortable, compact, held, settle } =
      await open();

    expect(appearanceGroup.classList).toContain('radio-group--vertical');
    expect(delayGroup.classList).toContain('radio-group--horizontal');
    expect(densityGroup.classList).toContain('radio-group--cards');

    for (const item of appearanceItems) {
      expect(item.classList).not.toContain('radio--card');
      expect(item.hasAttribute('tabindex')).toBe(false);
    }
    for (const item of densityItems) {
      expect(item.classList).toContain('radio--card');
      expect(item.hasAttribute('tabindex')).toBe(false);
      expect(item.hasAttribute('role')).toBe(false);
    }
    expect(densityItems[0].classList).toContain('radio--checked');
    expect(densityItems[1].classList).not.toContain('radio--checked');

    densityItems[1].querySelector('label')!.click();
    await settle();
    expect([comfortable.checked, compact.checked]).toEqual([false, true]);
    expect(densityItems[0].classList).not.toContain('radio--checked');
    expect(densityItems[1].classList).toContain('radio--checked');

    held.variant.set('horizontal');
    await settle();
    expect(appearanceGroup.classList).toContain('radio-group--horizontal');

    held.variant.set('cards');
    await settle();
    expect(appearanceGroup.classList).toContain('radio-group--cards');
    expect(appearanceItems[0].classList).toContain('radio--card');
  });

  it('describes an option with its explanation outside the label and keeps consumer descriptions first (TM-041, TM-042, L2-048)', async () => {
    const { system, light, dark, appearanceItems, words, held, settle } = await open();
    const explanation = appearanceItems[1].querySelector<HTMLElement>('.radio__description')!;
    expect(explanation.closest('label')).toBeNull();
    expect(explanation.hasAttribute('tabindex')).toBe(false);
    expect(words(system)).toEqual([
      'Saved per browser.',
      'Follows this device.',
      'Choose one appearance for this device.',
    ]);
    expect(words(light)).toEqual(['Paper canvas and surface.', 'Choose one appearance for this device.']);
    expect(dark. textContent).toBe('');
    expect(words(dark)).toEqual(['Choose one appearance for this device.']);

    held.systemHelp.set('');
    held.help.set('');
    await settle();
    expect(appearanceItems[0].querySelector('.radio__description')).toBeNull();
    expect(dark.hasAttribute('aria-describedby')).toBe(false);
  });

  it('marks the group and its radios invalid and announces the error in place of help without clearing the chosen option (L2-008, L2-047, L2-048)', async () => {
    const { appearanceGroup, groupMessage, appearanceItems, system, light, dark, words, held, settle } = await open();
    expect(groupMessage.isConnected).toBe(true);
    expect(light.checked).toBe(true);

    held.groupError.set('Choose an appearance for this device.');
    await settle();

    expect(appearanceGroup.classList).toContain('radio-group--invalid');
    expect(groupMessage.getAttribute('role')).toBe('status');
    expect(groupMessage.classList).toContain('inline-message--error');
    for (const item of appearanceItems) {
      expect(item.classList).toContain('radio--invalid');
    }
    for (const radio of [system, light, dark]) {
      expect(radio.getAttribute('aria-invalid')).toBe('true');
    }
    expect(words(light)).toEqual(['Paper canvas and surface.', 'Choose an appearance for this device.']);
    expect(light.checked).toBe(true);

    held.groupError.set('');
    await settle();
    expect(appearanceGroup.classList).not.toContain('radio-group--invalid');
    expect(groupMessage.classList).toContain('inline-message--hint');
    for (const radio of [system, light, dark]) {
      expect(radio.hasAttribute('aria-invalid')).toBe(false);
    }
  });

  it('marks a standalone radio option or bare native radio invalid while keeping its status region ready (L2-047, L2-048)', async () => {
    const { standalone, standaloneMessage, bare, words, held, settle } = await open();
    expect(standaloneMessage.isConnected).toBe(true);
    expect(standalone.hasAttribute('aria-invalid')).toBe(false);
    expect(words(standalone)).toEqual(['Follows this device.']);
    expect(bare.getAttribute('aria-label')).toBe('Blue');
    expect(bare.name).toBe('colour');
    expect(bare.classList).toContain('radio-control');
    expect(bare.closest('tm-radio')).toBeNull();
    expect(bare.hasAttribute('aria-invalid')).toBe(false);

    held.singleError.set('Choose an appearance.');
    held.bareInvalid.set(true);
    await settle();
    expect(standalone.getAttribute('aria-invalid')).toBe('true');
    expect(standaloneMessage.getAttribute('role')).toBe('status');
    expect(standaloneMessage.classList).toContain('inline-message--error');
    expect(words(standalone)).toEqual(['Follows this device.', 'Choose an appearance.']);
    expect(bare.getAttribute('aria-invalid')).toBe('true');
  });

  it('works with Angular reactive and template-driven forms and restores defaults on reset (L2-008, L2-047)', async () => {
    const { form, densityItems, comfortable, compact, ten, thirty, messages, plainLight, plainDark, held, settle } =
      await open();

    held.density.setValue('compact');
    choose(thirty);
    choose(messages);
    choose(plainDark);
    await settle();

    expect([comfortable.checked, compact.checked]).toEqual([false, true]);
    expect(densityItems[0].classList).not.toContain('radio--checked');
    expect(densityItems[1].classList).toContain('radio--checked');
    expect(held.mailSettings.controls.delay.value).toBe('30');
    expect(held.grouping).toBe('messages');
    expect([plainLight.checked, plainDark.checked]).toEqual([false, true]);

    held.density.reset('comfortable');
    held.mailSettings.reset({ delay: '10' });
    form.reset();
    await settle();

    expect([comfortable.checked, compact.checked]).toEqual([true, false]);
    expect(densityItems[0].classList).toContain('radio--checked');
    expect(densityItems[1].classList).not.toContain('radio--checked');
    expect([ten.checked, thirty.checked]).toEqual([true, false]);
    expect([plainLight.checked, plainDark.checked]).toEqual([true, false]);
  });

  it('dims and disables one option or a whole fieldset, including through Angular forms (TM-041, L2-047)', async () => {
    const { system, plainDark, appearanceItems, plainItems, held, settle } = await open();
    held.plainDarkOff.set(true);
    await settle();
    expect(plainDark.disabled).toBe(true);
    expect(plainItems[1].classList).toContain('radio--disabled');
    expect(plainItems[0].classList).not.toContain('radio--disabled');

    held.appearance.disable();
    await settle();
    expect(system.disabled).toBe(true);
    expect(appearanceItems[0].classList).toContain('radio--disabled');

    held.appearance.enable();
    held.groupDisabled.set(true);
    await settle();
    expect(appearanceItems[0].classList).toContain('radio--disabled');
  });

  it('leaves Tab, Space and arrow keys to the browser without intercepting keys (TM-041, L2-048)', async () => {
    const { light } = await open();
    expect(light.classList).toContain('radio-control');
    for (const key of [' ', 'Tab', 'ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft']) {
      expect(press(light, key)).toBe(true);
    }
    expect(press(light, 'Tab', { shiftKey: true })).toBe(true);
    expect(light.hasAttribute('tabindex')).toBe(false);
  });
});
