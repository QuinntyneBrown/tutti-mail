import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Button, Dialog, type DialogVariant, FieldControl, Link, Shortcut, TextField } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-dialog-story',
  imports: [Button, Dialog, FieldControl, Link, ReactiveFormsModule, Shortcut, TextField],
  templateUrl: './dialog.stories.html',
  styleUrl: './dialog.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'shortcut($event)' },
})
export default class DialogStory {
  readonly story = input.required<string>();
  protected readonly shown = signal(true);
  protected readonly help = computed(() => this.story() === 'shortcuts');
  protected readonly name = new FormControl('Sam', { nonNullable: true });
  private readonly edited = toSignal(this.name.valueChanges);
  protected readonly folders = ['Inbox', 'Starred', 'Sent', 'Drafts', 'Archive', 'Spam', 'Bin'];
  protected readonly variant = computed<DialogVariant>(() => {
    const story = this.story();
    if (story === 'state-invalid') return 'form';
    if (story === 'form' || story === 'destructive' || story === 'scrollable' || story === 'full-screen') return story;
    return 'default';
  });
  protected readonly hasError = computed(() => this.edited() === undefined ? this.story() === 'state-invalid' : !this.edited()?.trim());

  protected shortcut(event: KeyboardEvent) {
    if (this.help() && event.key === '?' && !event.ctrlKey && !event.altKey && !event.metaKey &&
      !(event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]'))) {
      this.shown.set(true);
    }
  }
}
