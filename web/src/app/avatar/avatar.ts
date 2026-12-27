import { Component, computed, input, ViewEncapsulation } from '@angular/core';
import { initials, nameOf, tone } from '../core/format';
import type { Address } from '../core/types';

@Component({
  selector: 'span[appAvatar]',
  templateUrl: './avatar.html',
  styleUrl: './avatar.scss',
  encapsulation: ViewEncapsulation.None,
  host: { '[class]': 'classes()', 'aria-hidden': 'true' },
})
export class Avatar {
  readonly appAvatar = input.required<Address>();
  readonly scale = input<'xs' | 'sm' | 'md' | 'lg'>('md');
  readonly letters = computed(() => initials(nameOf(this.appAvatar())));
  readonly classes = computed(
    () => `avatar avatar--${tone(this.appAvatar().address)}${this.scale() === 'md' ? '' : ` avatar--${this.scale()}`}`,
  );
}
