import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ICONS, type IconName } from './icons';

/** `<svg tmIcon="archive"></svg>`: decorative, so the control around it carries the accessible name. */
@Component({
  selector: 'svg[tmIcon]',
  templateUrl: './icon.html',
  styleUrl: './icon.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'icon',
    viewBox: '0 0 24 24',
    'aria-hidden': 'true',
    focusable: 'false',
    '[class.icon--sm]': "scale() === 'sm'",
    '[class.icon--lg]': "scale() === 'lg'",
  },
})
export class Icon {
  readonly tmIcon = input.required<IconName>();
  readonly scale = input<'sm' | 'md' | 'lg'>('md');
  protected readonly shapes = computed(() => ICONS[this.tmIcon()]);
}
