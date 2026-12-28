// Traces to: TM-040, TM-041, TM-042, L2-046, L2-048
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Button, FieldControl, FormLayout, TextField, type FormLayoutError, type FormLayoutMode } from '../../public-api';

@Component({
  imports: [Button, FieldControl, FormLayout, ReactiveFormsModule, TextField],
  templateUrl: './form-layout.spec.html',
  styleUrl: './form-layout.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly layout = signal<FormLayoutMode>('single');
  readonly busy = signal(false);
  readonly disabled = signal(false);
  readonly errors = signal<readonly FormLayoutError[]>([]);
  readonly name = new FormControl('Sam');
  attempts = 0;
  cancelled = false;

  validate() {
    this.attempts++;
    if (!this.name.value) this.errors.set([
      { control: 'display-name', message: 'Enter your name.' },
      { control: 'username', message: 'Choose a username.' },
    ]);
  }
}

async function open() {
  const fixture = TestBed.createComponent(Host);
  document.body.append(fixture.nativeElement);
  await fixture.whenStable();
  const form = (fixture.nativeElement as HTMLElement).querySelector('form')!;
  return {
    host: fixture.componentInstance, form,
    settle: () => fixture.whenStable(),
    save: form.querySelector<HTMLButtonElement>('button[type=submit]')!,
    name: form.querySelector('input')!,
    summary: () => form.querySelector<HTMLElement>('[tabindex="-1"]'),
  };
}

describe('Form layout', () => {
  it('groups fields under a visible legend in reading order in every mode (TM-042, L2-046)', async () => {
    const { form, host, settle } = await open();
    expect(form.getAttribute('aria-labelledby')).toBe(form.querySelector('legend')!.id);
    expect(form.querySelector('legend')!.textContent).toBe('Profile');
    for (const mode of ['single', 'two-columns', 'inline'] as const) {
      host.layout.set(mode);
      await settle();
      expect(form.querySelector('.form-layout__fields--' + mode)).toBeTruthy();
      expect([...form.querySelectorAll('input, button')].map(el => el.id || el.textContent?.trim()))
        .toEqual(['display-name', 'username', 'Cancel', 'Save']);
      expect(form.querySelector('[tabindex="1"]')).toBeNull();
    }
  });

  it('uses native submission for Enter without navigation and keeps Cancel separate (TM-041)', async () => {
    const { form, host, save } = await open();
    expect(form.noValidate).toBe(true);
    form.querySelector('button')!.click();
    expect(host.cancelled).toBe(true);
    expect(host.attempts).toBe(0);
    const event = new Event('submit', { cancelable: true });
    expect(form.dispatchEvent(event)).toBe(false);
    save.click();
    expect(host.attempts).toBe(2);
  });

  it('focuses the new summary and links each correction to its field on repeated failure (L2-048)', async () => {
    const { host, save, settle, summary } = await open();
    host.name.setValue('');
    await settle();
    for (const id of ['display-name', 'username']) {
      save.click();
      await settle();
      expect(document.activeElement).toBe(summary());
      const links = summary()!.querySelectorAll('a');
      expect([...links].map(a => a.textContent?.trim())).toEqual(['Enter your name.', 'Choose a username.']);
      summary()!.querySelector<HTMLAnchorElement>('a[href="#' + id + '"]')!.click();
      expect(document.activeElement?.id).toBe(id);
    }
  });

  it('lets the host recheck while editing without stealing focus (TM-042)', async () => {
    const { host, name, summary, settle } = await open();
    name.focus();
    host.errors.set([{ control: name.id, message: 'Check the name.' }]);
    await settle();
    expect(summary()).toBeTruthy();
    expect(document.activeElement).toBe(name);
    host.errors.set([]);
    await settle();
    expect(summary()).toBeNull();
  });

  it('locks submission and fields while pending, then focuses the failure without losing the draft (TM-040)', async () => {
    const { host, name, form, save, settle, summary } = await open();
    save.click();
    host.busy.set(true);
    await settle();
    expect(form.getAttribute('aria-busy')).toBe('true');
    expect(name.matches(':disabled')).toBe(true);
    expect(save.textContent).toContain('Saving…');
    form.requestSubmit();
    expect(host.attempts).toBe(1);
    host.errors.set([{ control: name.id, message: 'That name is in use.' }]);
    host.busy.set(false);
    await settle();
    expect(document.activeElement).toBe(summary());
    expect(name.value).toBe('Sam');
    expect(host.name.enabled).toBe(true);
    expect(name.matches(':disabled')).toBe(false);
  });

  it('keeps corrections readable without offering links to disabled fields (TM-042)', async () => {
    const { host, summary, settle } = await open();
    host.errors.set([{ control: 'display-name', message: 'Check the name.' }]);
    host.disabled.set(true);
    await settle();
    expect(summary()!.textContent).toContain('Check the name.');
    expect(summary()!.querySelector('a')).toBeNull();
    host.disabled.set(false);
    await settle();
    expect(summary()!.querySelector('a')?.hash).toBe('#display-name');
  });

  it('blocks all actions while disabled and respects a separately disabled control on restore (TM-042)', async () => {
    const { host, name, form, save, settle } = await open();
    host.name.disable();
    host.disabled.set(true);
    await settle();
    form.querySelector('button')!.click();
    save.click();
    form.requestSubmit();
    expect(host.cancelled).toBe(false);
    expect(host.attempts).toBe(0);
    host.disabled.set(false);
    await settle();
    expect(name.disabled).toBe(true);
    expect(save.matches(':disabled')).toBe(false);
  });
});
