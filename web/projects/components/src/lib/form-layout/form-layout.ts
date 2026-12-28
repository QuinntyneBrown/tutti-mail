import {
  afterRenderEffect, booleanAttribute, ChangeDetectionStrategy, Component, computed, ElementRef, input, output,
  signal, viewChild,
} from '@angular/core';
import { Button } from '../button/button';
import { Container } from '../container/container';
import { ErrorLink } from '../inline-message/error-link';

export type FormLayoutMode = 'single' | 'two-columns' | 'inline';

export interface FormLayoutError {
  /** ID of the control to focus when this correction is followed. */
  control: string;
  message: string;
}

let forms = 0;

/**
 * Project fields directly into the native form and mark secondary buttons with tmFormAction.
 * Use (attempt) to validate and save. Supply errors in reading order and bind the same messages
 * to the fields. For async work set submitting until the result (including errors) is ready.
 * Keep long addresses in a single column.
 */
@Component({
  selector: 'form[tmFormLayout]',
  imports: [Button, Container, ErrorLink],
  templateUrl: './form-layout.html',
  styleUrl: './form-layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'form-layout',
    novalidate: '',
    '[attr.aria-labelledby]': 'legendId',
    '[attr.aria-busy]': 'submitting() || null',
    '(submit)': 'submit($event)',
  },
})
export class FormLayout {
  readonly layout = input('single', {
    alias: 'tmFormLayout',
    transform: (mode: FormLayoutMode | ''): FormLayoutMode => mode || 'single',
  });
  readonly legend = input.required<string>();
  readonly errors = input<readonly FormLayoutError[]>([]);
  readonly submitting = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly submitLabel = input('Save');
  readonly submittingLabel = input('Saving…');
  readonly attempt = output<void>();

  protected readonly locked = computed(() => this.disabled() || this.submitting());
  protected readonly legendId = 'tm-form-legend-' + ++forms;
  private readonly summary = viewChild<ElementRef<HTMLElement>>('summary');
  private readonly awaitingResult = signal(false);

  constructor() {
    // Wait for the host's validation and for the summary links to be rendered.
    afterRenderEffect(() => {
      if (!this.awaitingResult() || this.submitting()) return;
      this.awaitingResult.set(false);
      this.summary()?.nativeElement.focus();
    });
  }

  protected submit(event: Event): void {
    event.preventDefault();
    if (this.locked()) return;
    this.awaitingResult.set(true);
    this.attempt.emit();
  }
}
