import {
  booleanAttribute, ChangeDetectionStrategy, Component, computed, input, output, signal, type OnChanges, type SimpleChanges,
} from '@angular/core';
import { NG_VALIDATORS, NG_VALUE_ACCESSOR, type AbstractControl, type ControlValueAccessor, type Validator } from '@angular/forms';
import { Button } from '../button/button';
import { Icon } from '../icon/icon';
import { InlineMessage } from '../inline-message/inline-message';
import { ProgressBar } from '../progress-bar/progress-bar';

export type FileUploadVariant = 'button' | 'drop-zone' | 'file-list';
export type UploadState = { status: 'uploading'; percent?: number } | { status: 'failed' };

const limit = 25 * 1024 * 1024;

/**
 * Bind a File[] form control. The host owns transfers and replaces states by file identity
 * as they progress. Files absent from the map are attached. Guard Send with form.valid.
 * Without a form, listen to filesChange for the current list.
 */
@Component({
  selector: 'tm-file-upload',
  imports: [Button, Icon, InlineMessage, ProgressBar],
  templateUrl: './file-upload.html',
  styleUrl: './file-upload.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: FileUpload, multi: true },
    { provide: NG_VALIDATORS, useExisting: FileUpload, multi: true },
  ],
})
export class FileUpload implements ControlValueAccessor, Validator, OnChanges {
  readonly variant = input<FileUploadVariant>('button');
  readonly label = input('');
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly dragging = input(false, { transform: booleanAttribute });
  readonly states = input<ReadonlyMap<File, UploadState>>(new Map());
  readonly filesChange = output<File[]>();
  readonly retry = output<File>();
  readonly openFile = output<File>();

  protected readonly files = signal<readonly File[]>([]);
  protected readonly error = signal('');
  private readonly formDisabled = signal(false);
  private readonly over = signal(false);
  protected readonly inactive = computed(() => this.disabled() || this.formDisabled());
  protected readonly highlighted = computed(() => !this.inactive() && (this.over() || this.dragging()));

  private change: (files: File[]) => void = () => {};
  protected touch: () => void = () => {};
  private revalidate: () => void = () => {};

  writeValue(files: File[] | null): void {
    this.files.set(files ?? []);
    this.error.set('');
  }

  registerOnChange(fn: (files: File[]) => void): void { this.change = fn; }
  registerOnTouched(fn: () => void): void { this.touch = fn; }
  setDisabledState(value: boolean): void { this.formDisabled.set(value); }
  registerOnValidatorChange(fn: () => void): void { this.revalidate = fn; }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['states']) this.revalidate();
    if (this.inactive()) this.over.set(false);
  }

  validate(control: AbstractControl<File[] | null>) {
    return control.value?.some(file => this.states().has(file)) ? { unfinishedUpload: true } : null;
  }

  protected choose(input: HTMLInputElement): void {
    const files = Array.from(input.files ?? []);
    input.value = '';
    this.add(files);
  }

  protected drag(event: DragEvent): void {
    if (event.type === 'dragleave') {
      if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) this.over.set(false);
      return;
    }
    const data = event.dataTransfer;
    if (!data?.types.includes('Files')) return;
    event.preventDefault();
    this.over.set(!this.inactive() && event.type !== 'drop');
    if (event.type === 'drop') this.add(Array.from(data.files));
  }

  private add(incoming: File[]): void {
    if (this.inactive() || !incoming.length) return;
    const files = [...this.files()];
    let total = files.reduce((sum, file) => sum + file.size, 0);
    const skipped: string[] = [];
    for (const file of incoming) {
      if (total + file.size > limit) {
        skipped.push(file.name);
      } else {
        total += file.size;
        files.push(file);
      }
    }
    this.error.set(skipped.length ? `Skipped ${skipped.join(', ')}. Attach up to 25 MiB in total.` : '');
    if (files.length !== this.files().length) this.update(files);
  }

  protected retryFile(file: File, picker: HTMLInputElement): void {
    // The Retry button disappears as soon as the host starts the transfer.
    picker.focus();
    this.retry.emit(file);
  }

  protected remove(index: number, picker: HTMLInputElement): void {
    picker.focus();
    this.error.set('');
    this.update(this.files().filter((_, i) => i !== index));
  }

  private update(files: File[]): void {
    this.files.set(files);
    this.change(files);
    this.filesChange.emit(files);
    this.touch();
  }

  protected size(bytes: number): string {
    return bytes < 1024 ? `${bytes} B` : `${Math.ceil(bytes / 1024)} KB`;
  }
}
