// Traces to: TM-041, TM-042, L2-046, L2-047, L2-049
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Dialog, type DialogVariant, Shortcut } from '../../public-api';

@Component({
  imports: [Dialog, Shortcut, ReactiveFormsModule],
  templateUrl: './dialog.spec.html',
  styleUrl: './dialog.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly shown = signal(false);
  readonly help = signal(false);
  readonly variant = signal<DialogVariant>('default');
  readonly busy = signal(false);
  readonly disabled = signal(false);
  readonly error = signal('');
  readonly name = new FormControl('Sam', { nonNullable: true });
  saved = '';
}

async function setup(variant: DialogVariant = 'default') {
  const fixture = TestBed.createComponent(Host);
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  const host = fixture.componentInstance;
  host.variant.set(variant);
  await fixture.whenStable();
  const opener = root.querySelector('button')!;
  const [panel, help] = root.querySelectorAll('dialog');
  // jsdom hides closed dialogs but does not implement the native top layer.
  for (const element of [panel, help]) {
    element.showModal ??= () => { element.open = true; };
    element.close ??= () => { element.open = false; };
  }
  opener.focus();
  opener.click();
  await fixture.whenStable();
  const [cancel, more, action] = panel.querySelectorAll('button');
  return { host, opener, panel, help, cancel, more, action, settle: () => fixture.whenStable() };
}

describe('Dialog', () => {
  it('names each modal from its own heading and projects body and actions (TM-042)', async () => {
    const { panel, help, more } = await setup();
    expect(document.getElementById(panel.getAttribute('aria-labelledby')!)?.textContent).toBe('Mail settings');
    expect(panel.getAttribute('aria-labelledby')).not.toBe(help.getAttribute('aria-labelledby'));
    expect(panel.textContent).toContain('Sam Okafor');
    expect(more.closest('.dialog__actions')).toBeTruthy();
  });

  it('focuses Cancel before Revoke and restores the opener on cancel (TM-041)', async () => {
    const { host, cancel, action, opener, settle } = await setup('destructive');
    expect(action.textContent).toContain('Revoke');
    expect(action.classList).toContain('button--danger');
    expect(document.activeElement).toBe(cancel);
    cancel.click();
    await settle();
    expect(host.shown()).toBe(false);
    expect(document.activeElement).toBe(opener);
    expect(host.saved).toBe('');
  });

  it('includes every action when the browser skips buttons on Tab (L2-049)', async () => {
    const { cancel, more, action } = await setup();
    for (const next of [more, action, cancel]) {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
      expect(document.activeElement).toBe(next);
    }
  });

  it('wraps Tab and Shift+Tab across projected form controls (L2-049)', async () => {
    const { panel, action } = await setup('form');
    const first = panel.querySelector('input')!;
    action.focus();
    action.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    expect(document.activeElement).toBe(first);
    first.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true }));
    expect(document.activeElement).toBe(action);
  });

  it('preserves edits after failure until the host closes the form (TM-041)', async () => {
    const { host, panel, action, settle } = await setup('form');
    const field = panel.querySelector('input')!;
    field.value = 'Sam Okafor';
    field.dispatchEvent(new Event('input'));
    action.click();
    expect(host.saved).toBe('Sam Okafor');
    host.error.set('Try again.');
    await settle();
    expect(panel.querySelector('[role=status]')?.textContent).toContain('Try again.');
    expect(field.value).toBe(host.saved);
    expect(host.shown()).toBe(true);
  });

  it('announces busy, blocks duplicate confirmation and still allows dismissal (TM-042)', async () => {
    const { host, panel, action, cancel, settle } = await setup();
    host.busy.set(true);
    await settle();
    expect(panel.querySelector('[role=status]')?.textContent).toContain('Saving…');
    expect(action.getAttribute('aria-busy')).toBe('true');
    action.click();
    expect(host.saved).toBe('');
    cancel.click();
    expect(host.shown()).toBe(false);
  });

  it('keeps invalid and disabled actions out of the tab cycle (TM-041)', async () => {
    const { host, action, more, cancel, settle } = await setup();
    host.disabled.set(true);
    host.error.set('Check the address.');
    await settle();
    expect(action.disabled).toBe(true);
    more.focus();
    more.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    expect(document.activeElement).toBe(cancel);
  });

  it('keeps actions outside the scroll region in full screen and scrollable dialogs (L2-046)', async () => {
    const { host, panel, cancel, settle } = await setup('full-screen');
    expect(panel.classList).toContain('dialog--full-screen');
    host.variant.set('scrollable');
    await settle();
    const body = panel.querySelector<HTMLElement>('.dialog__body')!;
    expect(body.tabIndex).toBe(0);
    expect(body.contains(cancel)).toBe(false);
  });

  it('closes shortcut help on native Escape cancellation and restores focus (L2-049)', async () => {
    const { host, cancel, opener, help, settle } = await setup();
    cancel.click();
    await settle();
    host.help.set(true);
    await settle();
    expect(help.querySelector('tm-shortcut')?.textContent).toContain('Archive');
    expect(document.activeElement).toBe(help.querySelector('button'));
    help.dispatchEvent(new Event('cancel', { cancelable: true }));
    await settle();
    expect(host.help()).toBe(false);
    expect(document.activeElement).toBe(opener);
  });
});
