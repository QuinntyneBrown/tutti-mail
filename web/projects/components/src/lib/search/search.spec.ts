import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { vi } from 'vitest';
import { Search, type SearchLookup, type SearchSuggestion } from '../../public-api';
import { press, render } from '../../testing/testing';

@Component({
  imports: [Search, ReactiveFormsModule],
  templateUrl: './search.spec.html',
  styleUrl: './search.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly control = new FormControl('from:sam');
  readonly shortcuts = signal(true);
  readonly loading = signal(false);
  readonly items = signal<SearchSuggestion[]>([
    { label: 'Sender', query: 'from:' },
    { label: 'Sam Okafor', query: 'from:sam@home.arpa' },
  ]);
  readonly runs: string[] = [];
  readonly requests: SearchLookup[] = [];
}

async function setup() {
  const fixture = TestBed.createComponent(Host);
  const host = fixture.componentInstance;
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  const settle = () => fixture.whenStable();
  await settle();
  const box = root.querySelector('input')!;
  const options = () => [...root.querySelectorAll('[role=option]')];
  const active = () => box.getAttribute('aria-activedescendant');
  const type = (value: string) => {
    box.value = value;
    box.dispatchEvent(new Event('input'));
  };
  return { host, root, box, options, active, type, settle, control: host.control };
}

describe('Search', () => {
  it('TM-042 L2-039 keeps native search semantics without a source of suggestions', async () => {
    const runs: unknown[] = [];
    const view = await render(Search, {
      inputs: { query: 'Sam', disabled: false },
      outputs: { searched: value => runs.push(value) },
    });
    const box = view.get<HTMLInputElement>('input[type=search]');
    expect(box.hasAttribute('role')).toBe(false);
    expect(box.hasAttribute('aria-expanded')).toBe(false);
    press(box, 'Enter');
    expect(runs).toEqual(['Sam']);
    await view.set({ disabled: true });
    expect(box.disabled).toBe(true);
    expect(view.get<HTMLButtonElement>('button').disabled).toBe(true);
  });

  it('TM-041 L2-049 slash respects other editors, modifiers and the shortcut preference', async () => {
    const { root, host, box, settle } = await setup();
    expect(press(root.querySelector('textarea')!, '/')).toBe(true);
    expect(press(root, '/', { ctrlKey: true })).toBe(true);
    host.shortcuts.set(false);
    await settle();
    expect(press(root, '/')).toBe(true);
    host.shortcuts.set(true);
    await settle();
    expect(press(root, '/')).toBe(false);
    expect(document.activeElement).toBe(box);
    expect(press(box, '/')).toBe(true);
  });

  it('TM-042 L2-039 names the combobox and runs the typed query unless an option was chosen', async () => {
    const { box, host, settle, active } = await setup();
    box.focus();
    await settle();
    expect(box.getAttribute('role')).toBe('combobox');
    expect(box.getAttribute('aria-label')).toBe('Search mail');
    expect(document.getElementById(box.getAttribute('aria-controls')!)?.getAttribute('role')).toBe('listbox');
    expect(active()).toBeNull();
    expect(press(box, 'Enter', { isComposing: true })).toBe(true);
    expect(press(box, 'Enter')).toBe(false);
    expect(host.runs).toEqual(['from:sam']);
    await settle();
    expect(box.getAttribute('aria-expanded')).toBe('false');
  });

  it('L2-039 cycles up and down through at most twelve options and submits a complete suggestion', async () => {
    const { box, host, settle, options, active, control } = await setup();
    host.items.set(Array.from({ length: 18 }, (_, i) => ({ label: 'Subject ' + i, query: 'subject:' + i })));
    box.focus();
    await settle();
    expect(options()).toHaveLength(12);
    press(box, 'ArrowUp');
    await settle();
    expect(active()).toBe(options()[11].id);
    press(box, 'ArrowDown');
    await settle();
    expect(options()[0].getAttribute('aria-selected')).toBe('true');
    press(box, 'Enter');
    await settle();
    expect(control.value).toBe('subject:0');
    expect(host.runs).toEqual(['subject:0']);
    expect(active()).toBeNull();
  });

  it('L2-039 waits for an operator value and supports pointer selection', async () => {
    const { box, host, settle, options, control } = await setup();
    box.focus();
    await settle();
    (options()[0] as HTMLElement).click();
    await settle();
    expect(control.value).toBe('from:');
    expect(document.activeElement).toBe(box);
    expect(host.runs).toEqual([]);
    press(box, 'Escape');
    expect(control.value).toBe('from:');
  });

  it('TM-040 TM-042 keeps filters and focus through loading, no matches and Escape', async () => {
    const { root, box, host, options, settle } = await setup();
    host.loading.set(true);
    box.focus();
    await settle();
    expect(options()).toHaveLength(0);
    expect(root.querySelector('[role=status]')!.textContent).toContain('Looking up');
    host.items.set([]);
    host.loading.set(false);
    await settle();
    expect(root.querySelector('[role=status]')!.textContent).toContain('No matches');
    expect(root.querySelector('[tmSearchFilters]')!.textContent).toBe('Unread');
    expect(press(box, 'Escape')).toBe(false);
    await settle();
    expect(box.value).toBe('from:sam');
    expect(document.activeElement).toBe(box);
    expect(box.getAttribute('aria-expanded')).toBe('false');
  });

  it('L2-039 clears to Inbox, restores forms silently and disables both controls', async () => {
    const { root, host, box, control, settle } = await setup();
    root.querySelector<HTMLButtonElement>('[aria-label="Clear search"]')!.click();
    await settle();
    expect(control.value).toBe('');
    expect(document.activeElement).toBe(box);
    box.blur();
    expect(control.touched).toBe(true);
    control.setValue('is:unread');
    control.disable();
    await settle();
    expect(box.value).toBe('is:unread');
    expect(box.disabled).toBe(true);
    expect(root.querySelector('button')!.disabled).toBe(true);
    expect(press(root, '/')).toBe(true);
    expect(host.runs).toEqual(['']);
  });

  it('L2-039 retries an interrupted lookup on reopen without announcing a false empty result', async () => {
    const { box, type, settle, root, host } = await setup();
    box.focus();
    type('new query');
    press(box, 'Escape');
    press(box, 'ArrowDown');
    await settle();
    expect(root.querySelector('[role=status]')!.textContent).toContain('Looking up');
    await vi.waitFor(() => expect(host.requests.map(r => r.query)).toEqual(['new query']));
  });

  it('L2-039 debounces nonblank edits for 80 ms and ignores superseded replies', async () => {
    const { box, host, type, options, settle } = await setup();
    box.focus();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      type('a');
      type('ab');
      vi.advanceTimersByTime(79);
      expect(host.requests).toHaveLength(0);
      vi.advanceTimersByTime(1);
      type('abc');
      vi.advanceTimersByTime(80);
      expect(host.requests.map(r => r.query)).toEqual(['ab', 'abc']);
      host.requests[1].respond([{ label: 'Current', query: 'abc' }]);
      host.requests[0].respond([{ label: 'Stale', query: 'ab' }]);
      await settle();
      expect(options().map(o => o.textContent?.trim())).toEqual(['Current']);
      type(' ');
      vi.advanceTimersByTime(100);
      expect(host.requests).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
  });
});
