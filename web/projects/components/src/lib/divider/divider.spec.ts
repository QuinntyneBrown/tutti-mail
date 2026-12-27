// Traces to: L2-046, L2-047, L2-048
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Divider, type DividerVariant } from './divider';

@Component({
  imports: [Divider],
  templateUrl: './divider.spec.html',
  styleUrl: './divider.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly variant = signal<DividerVariant>('horizontal');
  readonly inset = signal(false);
}

async function open(variant: DividerVariant = 'horizontal') {
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.variant.set(variant);
  await fixture.whenStable();
  const host = (fixture.nativeElement as HTMLElement).querySelector('tm-divider')!;
  const settle = () => fixture.whenStable();
  return { held: fixture.componentInstance, host, settle, rule: () => host.querySelector('hr')! };
}

const classes = (element: Element) => [...element.classList].sort();

describe('Divider', () => {
  it('is one native separator, horizontal by default, that adds no role of its own (TM-041, L2-048)', async () => {
    const { host, rule } = await open();
    expect(classes(host)).toEqual(['divider', 'divider--horizontal']);
    expect(host.querySelectorAll('hr')).toHaveLength(1);
    expect(rule().classList).toContain('divider__rule');
    expect(rule().hasAttribute('aria-orientation')).toBe(false);
    expect(host.hasAttribute('role')).toBe(false);
    // Text meant for the label variant is not drawn.
    expect(host.textContent).toBe('');
  });

  it('stays outside the tab sequence in every variant (TM-041, L2-048)', async () => {
    const { host, held, settle } = await open();
    for (const variant of ['horizontal', 'vertical', 'label'] as const) {
      held.variant.set(variant);
      await settle();
      expect(host.querySelectorAll('[tabindex], a, button, input'), variant).toHaveLength(0);
      expect(host.hasAttribute('tabindex'), variant).toBe(false);
    }
  });

  it('says that a vertical separator is vertical (TM-042, L2-048)', async () => {
    const { host, held, settle, rule } = await open('vertical');
    expect(classes(host)).toEqual(['divider', 'divider--vertical']);
    expect(rule().getAttribute('aria-orientation')).toBe('vertical');
    held.variant.set('horizontal');
    await settle();
    expect(rule().hasAttribute('aria-orientation')).toBe(false);
  });

  it('puts the label, as readable text, before the rule (TM-042, L2-048)', async () => {
    const { host, rule } = await open('label');
    expect(classes(host)).toEqual(['divider', 'divider--label']);
    const label = host.querySelector('.divider__label')!;
    expect(label.textContent!.trim()).toBe('Earlier');
    expect(label.closest('[aria-hidden]')).toBeNull();
    expect(label.nextElementSibling).toBe(rule());
  });

  it('can be inset to the message body (TM-042, L2-046)', async () => {
    const { host, held, settle } = await open();
    held.inset.set(true);
    await settle();
    expect(classes(host)).toEqual(['divider', 'divider--horizontal', 'divider--inset']);
  });
});
