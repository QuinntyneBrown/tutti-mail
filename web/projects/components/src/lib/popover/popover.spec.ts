// Traces to: TM-041, TM-042, L2-047, L2-048
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Button, Popover } from '../../public-api';

@Component({
  imports: [Button, Popover, ReactiveFormsModule],
  templateUrl: './popover.spec.html',
  styleUrl: './popover.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly shown = signal(false);
  readonly locked = signal(false);
  readonly actions = signal(false);
  readonly form = signal(false);
  readonly name = new FormControl('Sam');
  saved: string | null = null;

  save() {
    this.saved = this.name.value;
  }
}

async function setup() {
  const fixture = TestBed.createComponent(Host);
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  await fixture.whenStable();
  const [anchor, cancel, disabled] = root.querySelectorAll('button');
  const [panel, other] = root.querySelectorAll<HTMLElement>('[role=dialog]');
  return {
    anchor, cancel, disabled, panel, other, next: root.querySelector('a')!,
    host: fixture.componentInstance, settle: () => fixture.whenStable(),
  };
}

describe('Popover', () => {
  it('links each native disclosure to its named non-modal panel (TM-042)', async () => {
    const { anchor, panel, other } = await setup();
    expect(anchor.type).toBe('button');
    expect(anchor.textContent?.trim()).toBe('Account');
    expect(anchor.getAttribute('aria-haspopup')).toBe('dialog');
    expect(anchor.getAttribute('aria-controls')).toBe(panel.id);
    expect(panel.id).not.toBe(other.id);
    expect(panel.getAttribute('aria-modal')).not.toBe('true');
    expect(document.getElementById(panel.getAttribute('aria-labelledby')!)?.textContent).toBe('Mail settings');
    expect(anchor.getAttribute('aria-expanded')).toBe('false');
    expect(panel.hidden).toBe(true);
  });

  it('opens Title on native activation and returns on Cancel (TM-041)', async () => {
    const { anchor, cancel, panel, host, settle } = await setup();
    anchor.click();
    await settle();
    expect(panel.hidden).toBe(false);
    expect(panel.textContent).toContain('Sam Okafor');
    expect(panel.querySelectorAll('button')).toHaveLength(1);
    expect(anchor.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(cancel);
    cancel.click();
    await settle();
    expect(host.shown()).toBe(false);
    expect(document.activeElement).toBe(anchor);
  });

  it('keeps form edits local and lets the projected action save and close (TM-041, L2-048)', async () => {
    const { panel, host, anchor, settle } = await setup();
    host.form.set(true);
    host.actions.set(true);
    anchor.click();
    await settle();
    const field = panel.querySelector('input')!;
    expect(document.activeElement).toBe(field);
    field.value = 'Sam Okafor';
    field.dispatchEvent(new Event('input'));
    expect(host.saved).toBeNull();
    panel.querySelector<HTMLButtonElement>('[tmPopoverAction]')!.click();
    await settle();
    expect(host.saved).toBe('Sam Okafor');
    expect(panel.hidden).toBe(true);
    expect(document.activeElement).toBe(anchor);
  });

  it('consumes Escape from Actions before page shortcuts and restores focus (L2-048)', async () => {
    const { anchor, panel, host, settle } = await setup();
    host.actions.set(true);
    host.shown.set(true);
    await settle();
    const save = panel.querySelectorAll('button')[1];
    save.focus();
    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    save.dispatchEvent(escape);
    await settle();
    expect(escape.defaultPrevented).toBe(true);
    expect(panel.hidden).toBe(true);
    expect(document.activeElement).toBe(anchor);
    expect(host.saved).toBeNull();
  });

  it('closes on a second activation or outside interaction (TM-041)', async () => {
    const { anchor, panel, settle } = await setup();
    anchor.click();
    await settle();
    anchor.click();
    await settle();
    expect(panel.hidden).toBe(true);
    anchor.click();
    await settle();
    document.body.click();
    await settle();
    expect(panel.hidden).toBe(true);
  });

  it('allows focus to leave a non-modal panel without pulling it back (TM-041, L2-047)', async () => {
    const { anchor, panel, next, settle } = await setup();
    anchor.click();
    await settle();
    next.focus();
    await settle();
    expect(panel.hidden).toBe(true);
    expect(document.activeElement).toBe(next);
  });

  it('prevents disabled activation and dismisses when disabled while open (TM-042)', async () => {
    const { anchor, disabled, other, panel, host, settle } = await setup();
    expect(disabled.disabled).toBe(true);
    disabled.click();
    anchor.click();
    await settle();
    expect(other.hidden).toBe(true);
    host.locked.set(true);
    await settle();
    expect(anchor.disabled).toBe(true);
    expect(panel.hidden).toBe(true);
    expect(host.shown()).toBe(false);
  });
});
