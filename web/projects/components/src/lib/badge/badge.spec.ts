// Traces to: TM-041, TM-042, L2-046, L2-048
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Badge, type BadgeVariant } from './badge';

const VARIANTS: readonly BadgeVariant[] = ['neutral', 'info', 'success', 'warning', 'danger', 'solid', 'count'];

@Component({
  imports: [Badge],
  templateUrl: './badge.spec.html',
  styleUrl: './badge.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly variant = signal<BadgeVariant | undefined>(undefined);
  readonly text = signal('Revoked');
}

async function open(variant?: BadgeVariant) {
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.variant.set(variant);
  await fixture.whenStable();
  const host = (fixture.nativeElement as HTMLElement).querySelector('tm-badge')!;
  return { held: fixture.componentInstance, host, settle: () => fixture.whenStable() };
}

const classes = (element: Element) => [...element.classList].sort();

describe('Badge', () => {
  it('is neutral unless a variant is given (TM-042)', async () => {
    const fixture = TestBed.createComponent(Badge);
    await fixture.whenStable();
    expect(classes(fixture.nativeElement)).toEqual(['badge', 'badge--neutral']);
  });

  it('takes each of the guide’s variants, one at a time (TM-042)', async () => {
    const { host, held, settle } = await open('neutral');
    for (const variant of VARIANTS) {
      held.variant.set(variant);
      await settle();
      expect(classes(host), variant).toEqual(['badge', `badge--${variant}`]);
    }
  });

  it('says the status in words, whatever the colour (TM-041, L2-048)', async () => {
    const { host, held, settle } = await open('danger');
    expect(host.textContent!.trim()).toBe('Revoked');
    expect(host.closest('[aria-hidden]')).toBeNull();
    held.text.set('3 unread');
    held.variant.set('count');
    await settle();
    expect(host.textContent!.trim()).toBe('3 unread');
  });

  it('adds no tab stop, role or announcement in any variant (TM-041, L2-048)', async () => {
    const { host, held, settle } = await open();
    for (const variant of VARIANTS) {
      held.variant.set(variant);
      await settle();
      for (const name of ['tabindex', 'role', 'aria-live', 'aria-label']) {
        expect(host.hasAttribute(name), `${variant} ${name}`).toBe(false);
      }
      expect(host.querySelectorAll('*'), variant).toHaveLength(0);
    }
  });
});
