// Traces to: TM-040, TM-041, TM-042, L2-046, L2-048
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { press, render } from '../../testing/testing';
import { CodeBlock, CODE_BLOCK_WRITE } from './code-block';
import { InlineCode } from './code-inline';

@Component({
  imports: [InlineCode],
  templateUrl: './code-block.spec.html',
  styleUrl: './code-block.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class InlineCodeHost {}

const write = vi.fn<(text: string) => Promise<void>>();

async function open(inputs: Record<string, unknown>) {
  const copied: unknown[] = [];
  const failed: unknown[] = [];
  const view = await render(CodeBlock, {
    inputs,
    outputs: { copied: (text) => copied.push(text), copyFailed: (error) => failed.push(error) },
  });
  const code = view.get('pre > code');
  const button = () => view.get<HTMLButtonElement>('button');
  const status = () => view.get('[role="status"]').textContent?.trim();
  const settle = async () => {
    await Promise.resolve();
    await view.fixture.whenStable();
  };
  const click = async () => {
    button().click();
    await settle();
  };
  return { ...view, code, button, status, click, settle, copied, failed };
}

describe('CodeBlock', () => {
  beforeEach(() => {
    write.mockReset().mockResolvedValue(undefined);
    TestBed.configureTestingModule({ providers: [{ provide: CODE_BLOCK_WRITE, useValue: write }] });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('draws an inline literal as native code, with no tab stop (TM-040, TM-042)', async () => {
    const { get, host } = await render(InlineCodeHost);
    const code = get('code');
    expect(code.textContent).toBe('home.arpa');
    expect([...code.classList]).toEqual(['inline-code']);
    expect(code.hasAttribute('tabindex')).toBe(false);
    expect(code.hasAttribute('role')).toBe(false);
    expect(host.querySelector('button')).toBeNull();
  });

  it('keeps every space and line of a block, with no action unless asked (TM-042, L2-046)', async () => {
    const value = 'mkdir  mail\n  cd mail';
    const { host, code } = await open({ value });
    expect(code.textContent).toBe(value);
    expect(host.querySelector('button, [role="status"], [tabindex]')).toBeNull();
  });

  it('draws no trailing line break, so a pasted command does not run by itself (TM-042)', async () => {
    const { code, click } = await open({ value: 'tutti status\r\n\n', copy: true });
    expect(code.textContent).toBe('tutti status');
    await click();
    expect(write).toHaveBeenCalledWith('tutti status');
  });

  it('has a native Copy button, described by the literal beside it (TM-041, L2-048)', async () => {
    const { button, code, status } = await open({ value: 'home.arpa', copy: true });
    expect(button().type).toBe('button');
    expect(button().textContent?.trim()).toBe('Copy');
    expect(code.id).toBeTruthy();
    expect(button().getAttribute('aria-describedby')).toBe(code.id);
    // Enter and Space are the browser's own on a button: nothing takes them from it.
    expect(press(button(), 'Enter')).toBe(true);
    expect(press(button(), ' ')).toBe(true);
    // The status region is there, and silent, before there is anything to say.
    expect(status()).toBe('');
  });

  it('copies exactly the visible value and announces success (TM-042, L2-046, L2-048)', async () => {
    const value = 'curl "mail.home.arpa/?a=1&b=<2>"';
    const { code, button, status, click, copied, failed } = await open({ value, copy: true });
    button().focus();
    await click();
    expect(write.mock.calls).toEqual([[code.textContent]]);
    expect(code.textContent).toBe(value);
    expect(button().textContent?.trim()).toBe('Copied');
    expect(status()).toBe('Copied');
    expect(copied).toEqual([value]);
    expect(failed).toEqual([]);
  });

  it('offers to copy again a few seconds after the last press (TM-042)', async () => {
    const { button, status, fixture } = await open({ value: 'home.arpa', copy: true });
    // The view waits on timers too, so with the clock faked it is drawn by hand.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const after = async (ms: number) => {
      await vi.advanceTimersByTimeAsync(ms);
      fixture.detectChanges();
      return button().textContent?.trim();
    };
    button().click();
    expect(await after(2000)).toBe('Copied');
    button().click();
    expect(await after(2000)).toBe('Copied');
    expect(await after(1000)).toBe('Copy');
    expect(status()).toBe('');
    expect(write).toHaveBeenCalledTimes(2);
  });

  it('forgets "Copied" when the value changes, also while the write is under way (TM-042)', async () => {
    const { button, status, click, set, settle, copied } = await open({ value: 'home.arpa', copy: true });
    await click();
    await set({ value: 'mail.home.arpa' });
    expect(button().textContent?.trim()).toBe('Copy');
    expect(status()).toBe('');
    let finish!: () => void;
    write.mockReturnValueOnce(new Promise<void>((resolve) => (finish = resolve)));
    button().click();
    await set({ value: 'other.home.arpa' });
    finish();
    await settle();
    expect(button().textContent?.trim()).toBe('Copy');
    expect(status()).toBe('');
    expect(copied).toEqual(['home.arpa']);
  });

  it('says so when the browser refuses the clipboard (TM-042, L2-046)', async () => {
    const error = new Error('denied');
    write.mockRejectedValue(error);
    const { button, status, click, copied, failed } = await open({ value: 'home.arpa', copy: true });
    await click();
    expect(button().textContent?.trim()).toBe('Select the text above');
    expect(status()).toBe('Copy failed. Select the text above and copy it.');
    expect(copied).toEqual([]);
    expect(failed).toEqual([error]);
  });

  it('copies nothing while disabled (TM-041)', async () => {
    const { button, click } = await open({ value: 'home.arpa', copy: true, disabled: true });
    expect(button().disabled).toBe(true);
    await click();
    expect(write).not.toHaveBeenCalled();
  });

  it('makes a long command scroll in a named region that the keyboard reaches (TM-041, L2-047)', async () => {
    const observers: (() => void)[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(changed: () => void) {
          observers.push(changed);
        }
        observe() {}
        disconnect() {}
      },
    );
    const { get, settle } = await open({ value: 'home.arpa', label: 'Server address' });
    const pre = get('pre');
    const measure = async (scrollWidth: number) => {
      Object.defineProperty(pre, 'scrollWidth', { value: scrollWidth, configurable: true });
      Object.defineProperty(pre, 'clientWidth', { value: 300, configurable: true });
      observers.forEach((changed) => changed());
      await settle();
    };
    await measure(300);
    expect(pre.hasAttribute('tabindex')).toBe(false);
    expect(pre.hasAttribute('role')).toBe(false);
    await measure(900);
    expect(pre.getAttribute('tabindex')).toBe('0');
    expect(pre.getAttribute('role')).toBe('region');
    expect(pre.getAttribute('aria-label')).toBe('Server address');
    await measure(300);
    expect(pre.hasAttribute('tabindex')).toBe(false);
  });
});
