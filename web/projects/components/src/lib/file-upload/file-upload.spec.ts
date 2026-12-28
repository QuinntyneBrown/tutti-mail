import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FileUpload, type UploadState } from '../../public-api';

@Component({
  imports: [FileUpload, ReactiveFormsModule],
  templateUrl: './file-upload.spec.html',
  styleUrl: './file-upload.spec.scss',
})
class Host {
  files = new FormControl<File[]>([], { nonNullable: true });
  states = new Map<File, UploadState>();
  retried?: File;
  opened?: File;
}

function setup() {
  const fixture = TestBed.createComponent(Host);
  const host = fixture.componentInstance;
  const root: HTMLElement = fixture.nativeElement;
  fixture.detectChanges();
  const picker = root.querySelector('input')!;
  const refresh = () => fixture.detectChanges();
  function choose(...files: File[]) {
    Object.defineProperty(picker, 'files', { configurable: true, value: files });
    picker.dispatchEvent(new Event('change'));
    refresh();
  }
  function drag(type: string, files: File[]) {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', { value: { types: files.length ? ['Files'] : ['text/plain'], files } });
    picker.dispatchEvent(event);
    refresh();
    return event.defaultPrevented;
  }
  const action = (name: string) => root.querySelector<HTMLButtonElement>(`[aria-label="${name} note.pdf"]`)!;
  return { host, root, picker, choose, drag, refresh, action };
}

describe('File upload', () => {
  const a = new File(['a'], 'note.pdf');
  const b = new File(['b'], 'note.pdf');

  it('TM-041 uses a labelled native multiple picker, appends and resets with the form', () => {
    const { picker, host, choose, root, refresh } = setup();
    expect(picker.type).toBe('file');
    expect(picker.multiple).toBe(true);
    expect(picker.labels![0].textContent).toContain('Drop files or choose');
    picker.focus();
    expect(document.activeElement).toBe(picker);
    picker.blur();
    expect(host.files.touched).toBe(true);
    choose(a);
    choose(b);
    expect(host.files.value).toEqual([a, b]);
    host.files.reset();
    refresh();
    expect(root.querySelector('li')).toBeNull();
  });

  it('L2-043 accepts only file drags and clears the highlight on leave and drop', () => {
    const { drag, host, root } = setup();
    expect(drag('dragover', [])).toBe(false);
    expect(drag('dragover', [a])).toBe(true);
    expect(root.querySelector('.upload--dragging')).toBeTruthy();
    drag('dragleave', [a]);
    expect(root.querySelector('.upload--dragging')).toBeNull();
    drag('dragover', [a]);
    expect(drag('drop', [a, b])).toBe(true);
    expect(root.querySelector('.upload--dragging')).toBeNull();
    expect(host.files.value).toEqual([a, b]);
  });

  it('TM-042 disables chooser, drop and row actions together', () => {
    const { host, picker, drag, refresh, action } = setup();
    host.files.setValue([a]);
    host.files.disable();
    refresh();
    expect(picker.disabled).toBe(true);
    expect(action('Remove').disabled).toBe(true);
    expect(drag('drop', [b])).toBe(true);
    expect(host.files.value).toEqual([a]);
  });

  it('L2-043 blocks sending during progress and removes only the chosen duplicate name', () => {
    const { host, choose, root, action, picker } = setup();
    host.states = new Map([[a, { status: 'uploading', percent: 42 }]]);
    choose(a, b);
    expect(root.querySelector('progress')?.value).toBe(42);
    expect(host.files.invalid).toBe(true);
    action('Remove').click();
    expect(host.files.value).toHaveLength(1);
    expect(host.files.value[0]).toBe(b);
    expect(host.files.valid).toBe(true);
    expect(document.activeElement).toBe(picker);
  });

  it('L2-043 retains a failed file for retry and revalidates when the transfer completes', () => {
    const { host, choose, root, action, refresh } = setup();
    host.states = new Map([[a, { status: 'failed' }]]);
    choose(a);
    expect(root.textContent).toContain('Upload failed');
    expect(host.files.invalid).toBe(true);
    action('Retry').click();
    expect(host.retried).toBe(a);
    expect(host.files.value[0]).toBe(a);
    host.states = new Map();
    refresh();
    expect(host.files.valid).toBe(true);
    action('Open').click();
    expect(host.opened).toBe(a);
  });

  it('L2-043 names and skips only additions beyond the combined 25 MiB', () => {
    const { host, choose, root } = setup();
    const large = new File([], 'large.zip');
    Object.defineProperty(large, 'size', { value: 25 * 1024 * 1024 });
    choose(a);
    choose(large, b);
    expect(host.files.value).toEqual([a, b]);
    expect(root.textContent).toContain('large.zip');
    expect(root.textContent).toContain('25 MiB');
  });
});
