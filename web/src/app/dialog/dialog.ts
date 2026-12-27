import { afterNextRender, Component, ElementRef, inject, input, OnDestroy, output, ViewEncapsulation } from '@angular/core';

/** A modal dialog: the browser traps focus in it, closes it on Esc, and focus goes back where it was. */
@Component({
  selector: 'dialog[appDialog]',
  templateUrl: './dialog.html',
  styleUrl: './dialog.scss',
  encapsulation: ViewEncapsulation.None,
  host: {
    '[attr.aria-label]': 'label()',
    '(cancel)': 'cancel($event)',
    '(click)': 'outside($event)',
  },
})
export class Dialog implements OnDestroy {
  private readonly element = inject<ElementRef<HTMLDialogElement>>(ElementRef).nativeElement;
  private readonly from = document.activeElement as HTMLElement | null;
  readonly label = input.required<string>({ alias: 'appDialog' });
  readonly closed = output<void>();

  constructor() {
    afterNextRender(() => {
      this.element.showModal();
      this.element.querySelector<HTMLElement>('[autofocus]')?.focus();
    });
  }

  cancel(event: Event): void {
    event.preventDefault();
    this.closed.emit();
  }

  outside(event: MouseEvent): void {
    if (event.target === this.element) this.closed.emit();
  }

  ngOnDestroy(): void {
    this.element.close();
    if (this.from?.isConnected) this.from.focus();
  }
}
