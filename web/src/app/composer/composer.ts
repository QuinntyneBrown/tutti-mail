import { afterRenderEffect, Component, computed, ElementRef, inject, signal, untracked, viewChild, ViewEncapsulation } from '@angular/core';
import { Compose, type FileItem } from '../core/compose';
import { fileIcon, size as bytes } from '../core/format';
import { Ui } from '../core/ui';
import { Icon } from '../icon/icon';
import { RecipientField } from '../recipient-field/recipient-field';
import { fromEditor, toEditor } from './editor-html';

/** The floating composer: full screen on a phone or on request, minimised to its title bar. */
@Component({
  selector: 'div[appComposer]',
  imports: [Icon, RecipientField],
  templateUrl: './composer.html',
  styleUrl: './composer.scss',
  encapsulation: ViewEncapsulation.None,
  host: { '(window:resize)': 'measure()' },
})
export class Composer {
  readonly compose = inject(Compose);
  private readonly frame = viewChild<ElementRef<HTMLDialogElement>>('frame');
  private readonly editor = viewChild<ElementRef<HTMLElement>>('editor');
  private readonly chooser = viewChild<ElementRef<HTMLInputElement>>('chooser');
  readonly copies = signal(false);
  readonly dragging = signal(false);
  private readonly narrow = signal(matchMedia('(max-width: 47.99rem)').matches);
  private readonly ui = inject(Ui);
  /** Where the keyboard was before writing began. */
  private from: HTMLElement | null = null;
  private shown = 0;
  private opened = 0;
  private depth = 0;

  readonly state = computed(() => this.compose.state());
  readonly modal = computed(() => !!this.state() && (this.narrow() || this.compose.size() === 'full'));
  readonly min = computed(() => this.compose.size() === 'min' && !this.narrow());
  readonly files = computed(() =>
    (this.state()?.attachments ?? [])
      .filter((a) => !a.inline)
      .map((a) => ({ ...a, icon: fileIcon(a.name, a.contentType), bytes: bytes(a.size), percent: Math.round((a.progress ?? 0) * 100) })),
  );
  readonly saved = computed(
    () => ({ saving: 'Saving…', saved: 'Draft saved', offline: 'Kept in this browser', conflict: 'Not saved', error: 'Not saved', idle: '' })[this.compose.saveState()],
  );

  constructor() {
    // A dialog element either way, so that going full screen keeps the editor and what is in it.
    afterRenderEffect(() => {
      const frame = this.frame()?.nativeElement;
      const modal = this.modal();
      if (!frame) {
        if (this.opened) untracked(() => this.giveBack());
        return void (this.opened = 0);
      }
      const session = this.state()!.session;
      untracked(() => {
        if (!this.opened) this.from = document.activeElement instanceof HTMLElement && !frame.contains(document.activeElement) ? document.activeElement : null;
        const was = frame.open ? (frame.matches(':modal') ? 'modal' : 'shown') : 'closed';
        if (was === (modal ? 'modal' : 'shown') && this.opened === session) return;
        const focused = frame.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
        if (frame.open) frame.close();
        if (modal) frame.showModal();
        else frame.show();
        if (this.opened !== session) {
          this.opened = session;
          this.copies.set(!!(this.state()!.cc.length || this.state()!.bcc.length));
          this.focusFirst();
        } else focused?.focus();
      });
    });

    // The editor's content is set once for each draft; after that it is the person's.
    afterRenderEffect(() => {
      const editor = this.editor()?.nativeElement;
      const state = this.state();
      if (!editor || !state || this.shown === state.session) return;
      this.shown = state.session;
      editor.innerHTML = toEditor(state.html, (contentId) => untracked(() => state.attachments.find((a) => a.contentId === contentId)?.url));
    });
  }

  private giveBack(): void {
    if (document.activeElement && document.activeElement !== document.body) return;
    if (this.from?.isConnected && this.from !== document.body) this.from.focus();
    else if (this.ui.cursor()) this.ui.moved.update((n) => n + 1);
  }

  measure(): void {
    this.narrow.set(matchMedia('(max-width: 47.99rem)').matches);
  }

  private focusFirst(): void {
    const state = this.state()!;
    const frame = this.frame()!.nativeElement;
    if (state.focus === 'body') this.editor()!.nativeElement.focus();
    else frame.querySelector<HTMLInputElement>('input[data-autofocus]')?.focus();
  }

  subject(value: string): void {
    this.compose.edit({ subject: value });
  }

  typed(): void {
    const { html, text, inline } = fromEditor(this.editor()!.nativeElement);
    this.compose.edit({ formatted: html, text, inline });
  }

  format(command: 'bold' | 'italic' | 'underline' | 'insertUnorderedList' | 'insertOrderedList'): void {
    this.editor()!.nativeElement.focus();
    // Deprecated, but still how every browser edits rich text in place.
    document.execCommand(command);
    this.typed();
  }

  readonly linking = signal(false);
  private range?: Range;

  askLink(): void {
    const selection = getSelection();
    const editor = this.editor()!.nativeElement;
    this.range = selection?.rangeCount && editor.contains(selection.anchorNode) ? selection.getRangeAt(0).cloneRange() : undefined;
    this.linking.set(true);
    requestAnimationFrame(() => this.frame()!.nativeElement.querySelector<HTMLInputElement>('.composer__link input')?.focus());
  }

  link(address: string): void {
    this.linking.set(false);
    const editor = this.editor()!.nativeElement;
    editor.focus();
    if (this.range) {
      getSelection()!.removeAllRanges();
      getSelection()!.addRange(this.range);
    }
    let href = address.trim();
    if (!href) return;
    if (!/^(https?:|mailto:)/i.test(href)) href = `https://${href}`;
    if (getSelection()!.isCollapsed) {
      const link = Object.assign(document.createElement('a'), { href, textContent: href });
      if (this.range) this.range.insertNode(link);
      else editor.append(link);
    } else document.execCommand('createLink', false, href);
    this.typed();
  }

  /** Pasted things come in as plain words, or as images carried in the message. */
  paste(event: ClipboardEvent): void {
    event.preventDefault();
    const images = [...(event.clipboardData?.files ?? [])].filter((f) => f.type.startsWith('image/'));
    if (images.length) return this.insertImages(images);
    const text = event.clipboardData?.getData('text/plain');
    if (text) document.execCommand('insertText', false, text);
  }

  insertImages(files: Iterable<File>): void {
    const editor = this.editor()!.nativeElement;
    const images = [...files].filter((f) => /^image\/(png|jpeg|gif|webp)$/.test(f.type));
    this.compose.addFiles(images, true, (item: FileItem) => {
      const image = Object.assign(document.createElement('img'), { src: item.url!, alt: item.name });
      image.setAttribute('data-cid', item.contentId!);
      const selection = getSelection();
      if (selection?.rangeCount && editor.contains(selection.anchorNode)) {
        const range = selection.getRangeAt(0);
        range.deleteContents();
        range.insertNode(image);
        range.setStartAfter(image);
      } else editor.append(image);
      this.typed();
    });
  }

  attach(input: HTMLInputElement): void {
    this.compose.addFiles([...(input.files ?? [])], false);
    input.value = '';
  }

  picked(input: HTMLInputElement): void {
    this.insertImages(input.files ?? []);
    input.value = '';
  }

  private hasFiles(event: DragEvent): boolean {
    return !!event.dataTransfer?.types.includes('Files');
  }

  dragEnter(event: DragEvent): void {
    if (!this.hasFiles(event)) return;
    event.preventDefault();
    this.depth++;
    this.dragging.set(true);
  }

  dragOver(event: DragEvent): void {
    // Otherwise the browser would open a dropped file in place of the app.
    event.preventDefault();
  }

  dragLeave(): void {
    if (--this.depth <= 0) this.dragEnd();
  }

  private dragEnd(): void {
    this.depth = 0;
    this.dragging.set(false);
  }

  drop(event: DragEvent): void {
    // Text dragged within the editor or from elsewhere is not taken: only files.
    event.preventDefault();
    this.dragEnd();
    const files = [...(event.dataTransfer?.files ?? [])];
    if (files.length) this.compose.addFiles(files, false);
  }

  key(event: KeyboardEvent): void {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      void this.compose.send();
    } else if (event.key.toLowerCase() === 'a' && event.shiftKey && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      this.chooser()?.nativeElement.click();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      if (this.linking()) return this.linking.set(false);
      if (this.compose.size() === 'full' && !this.narrow()) return this.compose.size.set('floating');
      void this.compose.close();
    }
  }
}
