import { Component, inject, ViewEncapsulation } from '@angular/core';
import { KEY_SHEET } from '../core/commands';
import { Ui } from '../core/ui';
import { Dialog } from '../dialog/dialog';
import { Icon } from '../icon/icon';

@Component({
  selector: 'div[appShortcuts]',
  imports: [Dialog, Icon],
  templateUrl: './shortcut-sheet.html',
  styleUrl: './shortcut-sheet.scss',
  encapsulation: ViewEncapsulation.None,
})
export class ShortcutSheet {
  readonly ui = inject(Ui);
  readonly sheet = KEY_SHEET;
}
