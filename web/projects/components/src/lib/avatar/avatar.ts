import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import { Icon } from '../icon/icon';

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg';
export type AvatarVariant = 'image' | 'initials' | 'icon';
/** The label colours of the API and the design tokens. */
export const AVATAR_TONES = ['grey', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink'] as const;
export type AvatarTone = (typeof AVATAR_TONES)[number];

/** Up to two initials; a word gives its first letter or figure. */
function initialsOf(name: string): string {
  return name
    .normalize('NFC')
    .split(/[\s@._-]+/)
    .flatMap((word) => word.match(/[\p{L}\p{N}]/u)?.[0].toUpperCase() ?? [])
    .slice(0, 2)
    .join('');
}

/** A stable colour for an address, the same as the app's. */
function toneOf(address: string): AvatarTone {
  let hash = 0;
  for (const c of address.toLowerCase()) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

/**
 * `<tm-avatar name="Sam Okafor" address="sam@home.arpa" />`: a picture when there is a `src` that loads,
 * otherwise initials, otherwise the person icon. `status` adds a line of words after the portrait.
 *
 * The portrait is decorative, because the person's name is normally beside it. Where it stands alone, give it
 * a `label`. It is never in the tab order. Pictures must come from this server or the page itself (TM-045).
 */
@Component({
  selector: 'tm-avatar',
  imports: [Icon],
  templateUrl: './avatar.html',
  styleUrl: './avatar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': "'avatar avatar--' + variant() + ' avatar--' + size()",
    '[class.avatar--status]': '!!status()',
  },
})
export class Avatar {
  readonly name = input('');
  /** Stands in for a missing name, and chooses the colour. */
  readonly address = input('');
  readonly src = input('');
  readonly tone = input<AvatarTone>();
  readonly size = input<AvatarSize>('md');
  /** The accessible name of a portrait that stands alone. Without it the portrait is decorative. */
  readonly label = input('');
  readonly status = input('');

  private readonly failed = linkedSignal({ source: this.src, computation: () => false });
  private readonly subject = computed(() => this.name().trim() || this.address().trim());
  protected readonly initials = computed(() => initialsOf(this.subject()));
  protected readonly variant = computed<AvatarVariant>(() => {
    if (this.src() && !this.failed()) return 'image';
    return this.initials() ? 'initials' : 'icon';
  });
  protected readonly colour = computed(() => this.tone() ?? toneOf(this.address().trim() || this.subject()));
  protected readonly iconScale = computed(() => {
    const size = this.size();
    return size === 'lg' ? 'lg' : size === 'md' ? 'md' : 'sm';
  });

  protected fail(): void {
    this.failed.set(true);
  }
}
