import { Component, computed, inject, input, ViewEncapsulation } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { ICONS, type IconName } from './icons';

@Component({
  selector: 'svg[appIcon]',
  templateUrl: './icon.html',
  styleUrl: './icon.scss',
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'icon',
    viewBox: '0 0 24 24',
    'aria-hidden': 'true',
    '[class.icon--sm]': "scale() === 'sm'",
    '[class.icon--lg]': "scale() === 'lg'",
    '[innerHTML]': 'paths()',
  },
})
export class Icon {
  private readonly sanitizer = inject(DomSanitizer);
  readonly appIcon = input.required<IconName>();
  readonly scale = input<'sm' | 'md' | 'lg'>('md');
  // The paths are constants from the repository, never text from anywhere else.
  readonly paths = computed(() => this.sanitizer.bypassSecurityTrustHtml(ICONS[this.appIcon()]));
}
