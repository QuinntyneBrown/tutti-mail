import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, signal, type WritableSignal } from '@angular/core';
import { Button, FieldControl, FormLayout, TextField } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-form-layout-story',
  imports: [FormLayout, Button, TextField, FieldControl],
  templateUrl: './form-layout.stories.html',
  styleUrl: './form-layout.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class FormLayoutStory {
  readonly story = input.required<string>();
  protected readonly pair = computed(() => this.story() === 'two-columns');
  protected readonly name = signal('');
  protected readonly username = signal('');
  protected readonly attempted = linkedSignal(() => ['state-invalid', 'error-summary'].includes(this.story()));
  protected readonly touched = signal(false);
  protected readonly usernameTouched = signal(false);
  protected readonly saved = signal(false);
  protected readonly nameError = computed(() =>
    (this.attempted() || this.touched()) && !this.name().trim() ? 'Enter your name.' : '');
  protected readonly usernameError = computed(() =>
    this.pair() && (this.attempted() || this.usernameTouched()) && !this.username().trim() ? 'Enter a username.' : '');
  protected readonly errors = computed(() => this.attempted() ? [
    { control: 'profile-name', message: this.nameError() },
    { control: 'profile-username', message: this.usernameError() },
  ].filter(error => error.message) : []);

  protected leave(event: FocusEvent, touched: WritableSignal<boolean>): void {
    // Showing a message during a pointer press can move Save or Cancel out from under the pointer.
    const form = (event.target as HTMLInputElement).form;
    if (!form?.querySelector('button:active')) touched.set(true);
  }

  protected save(): void {
    this.attempted.set(true);
    this.saved.set(!this.errors().length);
  }

  protected cancel(): void {
    this.attempted.set(false);
    this.touched.set(false);
    this.name.set('');
    this.saved.set(false);
  }
}
