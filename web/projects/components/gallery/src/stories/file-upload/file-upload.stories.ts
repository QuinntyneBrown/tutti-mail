import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FileUpload, type UploadState } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-file-upload-story',
  imports: [FileUpload, ReactiveFormsModule],
  templateUrl: './file-upload.stories.html',
  styleUrl: './file-upload.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class FileUploadStory {
  readonly story = input.required<string>();
  private readonly file = new File([new Uint8Array(124 * 1024)], 'thermostat.pdf');
  protected readonly list = computed(() => new FormControl(
    { value: [this.file], disabled: this.story() === 'state-disabled' }, { nonNullable: true },
  ));
  protected readonly retried = signal(false);
  protected readonly opened = signal('');
  protected readonly states = computed(() => {
    const states = new Map<File, UploadState>();
    if (this.story() === 'state-uploading' || this.retried()) {
      states.set(this.file, { status: 'uploading', percent: 60 });
    } else if (this.story() === 'state-failed') {
      states.set(this.file, { status: 'failed' });
    }
    return states;
  });
}
