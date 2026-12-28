// Traces to: TM-041, TM-042, L2-047, L2-048
import { TestBed } from '@angular/core/testing';
import { Menu, type MenuItem } from '../../public-api';

const items: MenuItem[] = [
  { label: 'Archive', icon: 'archive', shortcut: ['E'] },
  { label: 'Mark unread', section: true, disabled: true },
  { label: 'Starred', checked: false },
  { label: 'Send later' },
  { label: 'Delete forever' },
];

async function setup() {
  const fixture = TestBed.createComponent(Menu);
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  const set = (name: string, value: unknown) => fixture.componentRef.setInput(name, value);
  set('items', items);
  const chosen: MenuItem[] = [];
  fixture.componentInstance.chosen.subscribe(item => chosen.push(item));
  const settle = () => fixture.whenStable();
  await settle();
  const trigger = root.querySelector('button')!;
  const panel = root.querySelector<HTMLElement>('[role=menu]')!;
  const entries = panel.querySelectorAll('button');
  const key = (key: string) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    document.activeElement!.dispatchEvent(event);
    return event;
  };
  const open = async () => {
    trigger.click();
    await settle();
  };
  return { trigger, panel, entries, chosen, set, settle, key, open };
}

describe('Menu', () => {
  it('links More to a collapsed named menu with icons, shortcut and sections (TM-042)', async () => {
    const { trigger, panel, entries, open } = await setup();
    expect(trigger.type).toBe('button');
    expect(trigger.textContent?.trim()).toBe('More');
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
    expect(trigger.getAttribute('aria-controls')).toBe(panel.id);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(panel.hidden).toBe(true);
    await open();
    expect(panel.hidden).toBe(false);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(panel.getAttribute('aria-label')).toBe('Mail actions');
    expect(entries[0].getAttribute('role')).toBe('menuitem');
    expect(entries[0].querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(entries[0].querySelector('kbd')?.textContent?.trim()).toBe('E');
    expect(entries[0].nextElementSibling?.querySelector('hr')).toBeTruthy();
    expect([...entries].every(entry => entry.tabIndex === -1)).toBe(true);
  });

  it('wraps through actions including checkboxes and skips separators (TM-041)', async () => {
    const { open, entries, key } = await setup();
    await open();
    expect(document.activeElement).toBe(entries[0]);
    key('ArrowUp');
    expect(document.activeElement).toBe(entries[4]);
    key('ArrowDown');
    expect(document.activeElement).toBe(entries[0]);
    key('End');
    expect(document.activeElement).toBe(entries[4]);
    key('Home');
    key('ArrowDown');
    expect(document.activeElement).toBe(entries[1]);
    key('ArrowDown');
    expect(document.activeElement).toBe(entries[2]);
  });

  it('cycles repeated initials, refines prefixes and consumes type-ahead locally (L2-048)', async () => {
    const { open, entries, key } = await setup();
    await open();
    expect(key('s').defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(entries[2]);
    key('S');
    expect(document.activeElement).toBe(entries[3]);
    key('t');
    expect(document.activeElement).toBe(entries[2]);
    key('d');
    expect(document.activeElement).toBe(entries[4]);
  });

  it('opens at either end and restores More on Escape without choosing (TM-041, L2-048)', async () => {
    const { trigger, panel, entries, key, settle, chosen } = await setup();
    trigger.focus();
    key('ArrowUp');
    await settle();
    expect(document.activeElement).toBe(entries[4]);
    expect(key('Escape').defaultPrevented).toBe(true);
    await settle();
    expect(panel.hidden).toBe(true);
    expect(document.activeElement).toBe(trigger);
    key('ArrowDown');
    await settle();
    expect(document.activeElement).toBe(entries[0]);
    expect(chosen).toEqual([]);
  });

  it('names the destructive effect and emits only the chosen action (TM-041)', async () => {
    const { open, entries, chosen, trigger, panel, settle } = await setup();
    await open();
    expect(entries[4].textContent?.trim()).toBe('Delete forever');
    entries[4].click();
    await settle();
    expect(chosen).toEqual([items[4]]);
    expect(panel.hidden).toBe(true);
    expect(document.activeElement).toBe(trigger);
  });

  it('reflects the host’s checked state visibly and to assistive technology (TM-042)', async () => {
    const { open, entries, chosen, set, panel, settle } = await setup();
    await open();
    expect(entries[2].getAttribute('role')).toBe('menuitemcheckbox');
    expect(entries[2].getAttribute('aria-checked')).toBe('false');
    expect(entries[0].hasAttribute('aria-checked')).toBe(false);
    entries[2].click();
    expect(chosen).toEqual([items[2]]);
    await settle();
    set('items', [{ ...items[2], checked: true }]);
    await open();
    const checked = panel.querySelector('[role=menuitemcheckbox]');
    expect(checked?.getAttribute('aria-checked')).toBe('true');
    expect(checked?.querySelector('svg')).toBeTruthy();
  });

  it('dismisses on outside interaction, Tab or a second click (TM-041, L2-047)', async () => {
    const { open, panel, key, trigger, settle } = await setup();
    await open();
    document.body.click();
    await settle();
    expect(panel.hidden).toBe(true);
    await open();
    expect(key('Tab').defaultPrevented).toBe(false);
    await settle();
    expect(panel.hidden).toBe(true);
    await open();
    trigger.click();
    await settle();
    expect(panel.hidden).toBe(true);
  });

  it('leaves focus on an outside control and preserves modified shortcuts (L2-047, L2-048)', async () => {
    const { open, panel, entries, settle } = await setup();
    await open();
    const modified = new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true, cancelable: true });
    entries[0].dispatchEvent(modified);
    expect(modified.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(entries[0]);
    const next = document.createElement('button');
    panel.parentElement!.after(next);
    try {
      next.focus();
      await settle();
      expect(document.activeElement).toBe(next);
      expect(panel.hidden).toBe(true);
    } finally {
      next.remove();
    }
  });

  it('keeps disabled items discoverable but inert and closes when unavailable (TM-042)', async () => {
    const { open, panel, entries, chosen, trigger, set, settle } = await setup();
    await open();
    expect(entries[1].getAttribute('aria-disabled')).toBe('true');
    entries[1].click();
    expect(chosen).toEqual([]);
    expect(panel.hidden).toBe(false);
    set('disabled', true);
    await settle();
    expect(trigger.disabled).toBe(true);
    expect(panel.hidden).toBe(true);
    set('disabled', false);
    set('items', []);
    await settle();
    expect(trigger.disabled).toBe(true);
  });
});
