// Traces to: TM-041, TM-042, L2-048
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Button, Tooltip, TooltipTrigger } from '../../public-api';

@Component({
  imports: [Button, Tooltip, TooltipTrigger],
  templateUrl: './tooltip.spec.html',
  styleUrl: './tooltip.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly description = signal('Archive');
  readonly keys = signal<string[]>([]);
  actions = 0;
}

async function open() {
  const fixture = TestBed.createComponent(Host);
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  await fixture.whenStable();
  const [wrap, disabled] = root.querySelectorAll('tm-tooltip');
  const [button, off] = root.querySelectorAll('button');
  const [hint, other] = root.querySelectorAll<HTMLElement>('[role=tooltip]');
  return {
    wrap, disabled, button, off, hint, other, next: root.querySelector('a')!,
    host: fixture.componentInstance, settle: () => fixture.whenStable(),
  };
}

function escape(target: Element) {
  const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event.defaultPrevented;
}

describe('Tooltip', () => {
  it('keeps visible labels and appends a unique description before focus (TM-042)', async () => {
    const { button, off, hint, other } = await open();
    expect(button.textContent?.trim()).toBe('Archive');
    expect(hint.hidden).toBe(true);
    expect(hint.id).toBeTruthy();
    expect(hint.id).not.toBe(other.id);
    expect(button.getAttribute('aria-describedby')).toBe('extra ' + hint.id);
    expect(off.getAttribute('aria-describedby')).toBe(other.id);
    expect(hint.textContent?.trim()).toBe('Archive');
    expect(hint.querySelector('kbd')).toBeNull();
  });

  it('shows on focus, dismisses once on Escape and reopens on return (TM-041, L2-048)', async () => {
    const { button, next, hint, settle } = await open();
    button.focus();
    await settle();
    expect(hint.hidden).toBe(false);
    expect(escape(button)).toBe(true);
    await settle();
    expect(hint.hidden).toBe(true);
    expect(document.activeElement).toBe(button);
    expect(escape(button)).toBe(false);
    next.focus();
    button.focus();
    await settle();
    expect(hint.hidden).toBe(false);
    next.focus();
    await settle();
    expect(hint.hidden).toBe(true);
  });

  it('keeps the hint until both focus and hover leave (TM-042)', async () => {
    const { wrap, button, hint, settle } = await open();
    wrap.dispatchEvent(new MouseEvent('mouseenter'));
    await settle();
    expect(hint.hidden).toBe(false);
    button.focus();
    wrap.dispatchEvent(new MouseEvent('mouseleave'));
    await settle();
    expect(hint.hidden).toBe(false);
    wrap.dispatchEvent(new MouseEvent('mouseenter'));
    button.blur();
    await settle();
    expect(hint.hidden).toBe(false);
    wrap.dispatchEvent(new MouseEvent('mouseleave'));
    await settle();
    expect(hint.hidden).toBe(true);
  });

  it('dismisses hover with Escape while focus stays elsewhere (TM-041)', async () => {
    const { wrap, next, hint, settle } = await open();
    next.focus();
    wrap.dispatchEvent(new MouseEvent('mouseenter'));
    await settle();
    expect(escape(next)).toBe(true);
    await settle();
    expect(document.activeElement).toBe(next);
    expect(hint.hidden).toBe(true);
  });

  it('can explain a disabled action without making it focusable (TM-042)', async () => {
    const { disabled, off, other, settle } = await open();
    disabled.dispatchEvent(new MouseEvent('mouseenter'));
    await settle();
    expect(other.hidden).toBe(false);
    expect(off.disabled).toBe(true);
    off.focus();
    expect(document.activeElement).not.toBe(off);
  });

  it('renders plain text and optional shortcut caps without taking over actions (L2-048)', async () => {
    const { button, host, hint, settle } = await open();
    host.description.set('<a>Archive</a>');
    host.keys.set(['E']);
    button.focus();
    await settle();
    expect(hint.textContent).toContain('<a>Archive</a>');
    expect(hint.querySelector('a, button, [tabindex]')).toBeNull();
    expect(hint.querySelector('tm-shortcut kbd')?.textContent?.trim()).toBe('E');
    button.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', bubbles: true }));
    expect(host.actions).toBe(0);
    button.click();
    expect(host.actions).toBe(1);
  });
});
