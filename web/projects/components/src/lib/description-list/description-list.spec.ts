// Traces to: TM-041, TM-042, L2-046, L2-048
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DescriptionList, type DescriptionListVariant } from './description-list';

@Component({
  imports: [DescriptionList],
  templateUrl: './description-list.spec.html',
  styleUrl: './description-list.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly variant = signal<DescriptionListVariant | ''>('');
  copies = 0;
}

async function open(variant: DescriptionListVariant | '' = '') {
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.variant.set(variant);
  await fixture.whenStable();
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  return {
    held: fixture.componentInstance,
    list: root.querySelector('dl') as HTMLElement,
    settle: () => fixture.whenStable(),
  };
}

const style = (element: Element) => getComputedStyle(element);

describe('DescriptionList', () => {
  afterEach(() => document.body.replaceChildren());

  it('is horizontal unless told otherwise, and takes each variant (TM-042, L2-046)', async () => {
    const { list, held, settle } = await open();
    expect(list.classList).toContain('description-list--horizontal');
    for (const variant of ['vertical', 'horizontal'] as const) {
      held.variant.set(variant);
      await settle();
      expect([...list.classList].sort()).toEqual(['description-list', `description-list--${variant}`]);
    }
  });

  it('stays a native list that reads each term before its value (TM-041, L2-048)', async () => {
    const { list } = await open();
    expect(list.tagName).toBe('DL');
    expect(list.hasAttribute('role')).toBe(false);
    expect([...list.querySelectorAll('dt, dd')].map((el) => `${el.tagName} ${el.textContent!.trim()}`)).toEqual([
      'DT Server',
      'DD M5',
      'DT Host',
      'DD home.arpa Copy',
    ]);
    // Nothing is moved on screen out of that order.
    for (const element of list.querySelectorAll('*')) {
      expect(['', '0']).toContain(style(element).order);
      expect(style(element).flexDirection).not.toContain('reverse');
    }
  });

  it('gives Tab the copy actions only (TM-041, L2-048)', async () => {
    const { list, held } = await open();
    expect(list.hasAttribute('tabindex')).toBe(false);
    const reachable = [...list.querySelectorAll('a[href], button, input, [tabindex]')];
    expect(reachable.map((el) => el.getAttribute('aria-label'))).toEqual(['Copy host']);
    (reachable[0] as HTMLButtonElement).click();
    expect(held.copies).toBe(1);
  });

  it('keeps each term with its value, side by side or stacked (TM-042, L2-046)', async () => {
    const { list, held, settle } = await open();
    const group = list.querySelector('div')!;
    expect(style(list).flexWrap).toBe('wrap');
    expect(style(group).display).toBe('flex');
    // A value too long for its row moves below its term.
    expect(style(group).flexWrap).toBe('wrap');
    held.variant.set('vertical');
    await settle();
    expect(style(list).flexDirection).toBe('column');
    expect(style(group).flexDirection).toBe('column');
  });

  it('wraps a long hostname rather than widening the page (TM-042, L2-046)', async () => {
    const { list } = await open();
    for (const value of list.querySelectorAll('dt, dd')) {
      expect(style(value).overflowWrap).toBe('anywhere');
      expect(parseFloat(style(value).minWidth)).toBe(0);
    }
  });

  it('puts a copy action at the end of its value (TM-041, L2-048)', async () => {
    const { list } = await open();
    const [plain, copied] = list.querySelectorAll('dd');
    expect(style(copied).display).toBe('flex');
    expect(style(copied).flexWrap).toBe('wrap');
    expect(style(plain).display).not.toBe('flex');
  });

  it('stays hidden when it is hidden (TM-041)', async () => {
    const { list } = await open();
    list.hidden = true;
    expect(style(list).display).toBe('none');
  });
});
