import { Component, inject, ViewEncapsulation } from '@angular/core';
import { Toasts } from '../core/toast';
import { Icon } from '../icon/icon';

@Component({
  selector: 'div[appToast]',
  imports: [Icon],
  templateUrl: './toast.html',
  styleUrl: './toast.scss',
  encapsulation: ViewEncapsulation.None,
})
export class Toast {
  readonly toasts = inject(Toasts);
  private opened = false;

  /** In the top layer, so that it shows above a full-screen composer or a dialog. */
  raise(element: HTMLElement): void {
    queueMicrotask(() => {
      if (element.isConnected && !element.matches(':popover-open')) element.showPopover();
    });
  }
}
