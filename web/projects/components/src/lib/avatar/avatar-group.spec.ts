// Traces to: L2-046, L2-048
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Avatar } from './avatar';
import { AvatarGroup } from './avatar-group';

@Component({
  imports: [Avatar, AvatarGroup],
  templateUrl: './avatar-group.spec.html',
  styleUrl: './avatar-group.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly more = signal(2);
  readonly label = signal('');
}

async function open() {
  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  const host = (fixture.nativeElement as HTMLElement).querySelector('tm-avatar-group')!;
  return { held: fixture.componentInstance, host, settle: () => fixture.whenStable() };
}

describe('AvatarGroup', () => {
  it('draws its portraits and counts the rest in words and figures (TM-042, L2-048)', async () => {
    const { host, held, settle } = await open();
    expect(host.classList).toContain('avatar-group');
    expect(host.querySelectorAll('tm-avatar')).toHaveLength(2);
    const more = host.querySelector('.avatar-group__more')!;
    expect(more.querySelector('[aria-hidden="true"]')!.textContent).toBe('+2');
    expect(more.querySelector('.sr-only')!.textContent).toBe('2 more');
    expect(host.hasAttribute('role')).toBe(false);
    held.more.set(0);
    await settle();
    expect(host.querySelector('.avatar-group__more')).toBeNull();
  });

  it('is one picture with one name when labelled, outside the tab order (TM-041, TM-042, L2-048)', async () => {
    const { host, held, settle } = await open();
    held.label.set('Sam Okafor, Avery Chen and 2 more');
    await settle();
    expect(host.getAttribute('role')).toBe('img');
    expect(host.getAttribute('aria-label')).toBe('Sam Okafor, Avery Chen and 2 more');
    expect(host.querySelectorAll('[tabindex], a, button')).toHaveLength(0);
  });
});
