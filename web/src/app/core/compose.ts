import { computed, inject, Injectable, signal } from '@angular/core';
import { escapeHtml, textToHtml } from '../composer/editor-html';
import { Api, ApiError, messageOf } from './api';
import { Connection } from './connection';
import { LiveEvents } from './events';
import { fullTime, nameOf } from './format';
import { SessionStore } from './session';
import { Toasts } from './toast';
import type { Attachment, Draft, DraftContent, Message, Submission } from './types';

export interface FileItem {
  key: number;
  id?: string;
  name: string;
  size: number;
  contentType: string;
  inline: boolean;
  contentId?: string | null;
  /** A local address for showing an inline image. */
  url?: string;
  progress?: number;
  error?: string;
  cancel?: () => void;
}

export interface ComposeState {
  /** Changes for each new composer, so that the editor starts over. */
  session: number;
  draftId: string | null;
  revision: number;
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  html: string;
  text: string;
  /** The editor's content when it was formatted; null for plain words. */
  formatted: string | null;
  inline: string[];
  attachments: FileItem[];
  replyToMessageId: string | null;
  heading: string;
  focus: 'to' | 'body';
}

export interface Banner {
  kind: 'danger' | 'warning';
  title?: string;
  text: string;
}

export type SaveState = 'idle' | 'saving' | 'saved' | 'offline' | 'conflict' | 'error';
export type ComposerSize = 'floating' | 'full' | 'min';

const MAX_BYTES = 25 * 1024 * 1024;
const BACKUP = 'tutti-mail.draft.';

/** The message being written: saved as it is typed, kept here while the server is away (TM-026, TM-028). */
@Injectable({ providedIn: 'root' })
export class Compose {
  private readonly api = inject(Api);
  private readonly session = inject(SessionStore);
  private readonly connection = inject(Connection);
  private readonly toasts = inject(Toasts);

  readonly state = signal<ComposeState | null>(null);
  readonly size = signal<ComposerSize>('floating');
  readonly saveState = signal<SaveState>('idle');
  readonly banner = signal<Banner | null>(null);
  readonly sending = signal(false);
  readonly isOpen = computed(() => !!this.state());

  private count = 0;
  private fileCount = 0;
  private dirty = false;
  private timer?: ReturnType<typeof setTimeout>;
  private saving: Promise<void> = Promise.resolve();
  private readonly pending = new Map<string, () => void>();
  private readonly deliveredListeners: ((messageId: string | null) => void)[] = [];

  constructor() {
    inject(LiveEvents).onSubmission((id) => this.pending.get(id)?.());
    this.connection.onBack(() => {
      if (this.dirty) void this.save();
    });
    this.session.onEnd(() => {
      clearTimeout(this.timer);
      this.state.set(null);
      this.dirty = false;
      for (const key of Object.keys(localStorage)) if (key.startsWith(BACKUP)) localStorage.removeItem(key);
    });
  }

  onDelivered(listener: (messageId: string | null) => void): void {
    this.deliveredListeners.push(listener);
  }

  private blank(): ComposeState {
    return {
      session: ++this.count,
      draftId: null,
      revision: 0,
      to: [],
      cc: [],
      bcc: [],
      subject: '',
      html: this.signature(),
      text: this.session.account()?.signature ?? '',
      formatted: null,
      inline: [],
      attachments: [],
      replyToMessageId: null,
      heading: 'New message',
      focus: 'to',
    };
  }

  private signature(): string {
    const signature = this.session.account()?.signature?.trim();
    return signature ? `<br><br>${textToHtml(signature)}` : '';
  }

  private show(state: ComposeState, saveState: SaveState = 'idle'): void {
    void this.flush();
    clearTimeout(this.timer);
    this.dirty = false;
    this.banner.set(null);
    this.saveState.set(saveState);
    this.sending.set(false);
    this.size.set(this.size() === 'full' ? 'full' : 'floating');
    this.state.set(state);
  }

  write(to: string[] = []): void {
    const current = this.state();
    // Pressing Write again brings back the composer instead of losing what is in it.
    if (current && !to.length && !current.replyToMessageId && !current.draftId) return this.size.set('floating');
    this.show({ ...this.blank(), to, focus: to.length ? 'body' : 'to' });
  }

  reply(message: Message, all: boolean): void {
    const me = this.session.me().toLowerCase();
    const mine = message.from.address.toLowerCase() === me;
    let to = mine ? message.to.map((a) => a.address) : [message.from.address];
    let cc: string[] = [];
    if (all) {
      to = [...to, ...message.to.map((a) => a.address)];
      cc = message.cc.map((a) => a.address);
      to = unique(to.filter((a) => a.toLowerCase() !== me));
      cc = unique(cc.filter((a) => a.toLowerCase() !== me && !to.includes(a)));
      if (!to.length && !cc.length) to = [this.session.me()];
    }
    const subject = prefixed('Re:', message.subject);
    this.show({ ...this.blank(), to, cc, subject, replyToMessageId: message.id, heading: subject, focus: 'body' });
  }

  async forward(message: Message): Promise<void> {
    const subject = prefixed('Fwd:', message.subject);
    const signature = this.session.account()?.signature?.trim();
    const quoted = [
      '---------- Forwarded message ----------',
      `From: ${nameOf(message.from)} <${message.from.address}>`,
      `Date: ${fullTime(message.date)}`,
      `Subject: ${message.subject}`,
      `To: ${message.to.map((a) => a.address).join(', ')}`,
      '',
      message.text,
    ].join('\n');
    const text = `${signature ? `\n\n${signature}` : ''}\n\n${quoted}`;
    this.show({ ...this.blank(), subject, heading: subject, text, html: `<br>${escapeHtml(text).replace(/\n/g, '<br>')}` });
    const session = this.state()!.session;
    // The files come along as uploads of their own, so that they can be taken off again.
    for (const attachment of message.attachments) {
      try {
        const answer = await fetch(`/api/v1/attachments/${attachment.id}`);
        if (!answer.ok) throw new Error();
        const file = new File([await answer.blob()], attachment.name, { type: attachment.contentType });
        if (this.state()?.session !== session) return;
        this.addFiles([file], false);
      } catch {
        this.banner.set({ kind: 'warning', text: `${attachment.name} could not be attached. Add it again.` });
      }
    }
  }

  /** Opens a stored draft, fetching its inline images so that they show. */
  async openDraft(id: string): Promise<void> {
    if (this.state()?.draftId === id) return this.size.set('floating');
    const draft = await this.api.get<Draft>(`/drafts/${id}`);
    const content = draft.content;
    const attachments: FileItem[] = await Promise.all(
      draft.attachments.map(async (a: Attachment) => {
        const item: FileItem = { key: ++this.fileCount, ...a };
        if (a.inline) {
          const answer = await fetch(`/api/v1/attachments/${a.id}`).catch(() => null);
          if (answer?.ok) item.url = URL.createObjectURL(new Blob([await answer.arrayBuffer()], { type: a.contentType }));
        }
        return item;
      }),
    );
    this.show(
      {
        ...this.blank(),
        draftId: draft.id,
        revision: draft.revision,
        to: content.to ?? [],
        cc: content.cc ?? [],
        bcc: content.bcc ?? [],
        subject: content.subject ?? '',
        text: content.text ?? '',
        formatted: content.html ?? null,
        html: content.html || textToHtml(content.text ?? ''),
        inline: attachments.filter((a) => a.inline).map((a) => a.contentId!),
        attachments,
        replyToMessageId: content.replyToMessageId ?? null,
        heading: content.subject || 'New message',
        focus: content.to?.length ? 'body' : 'to',
      },
      'saved',
    );
  }

  edit(change: Partial<ComposeState>): void {
    const state = this.state();
    if (!state) return;
    this.state.set({ ...state, ...change });
    this.changed();
  }

  private changed(): void {
    this.dirty = true;
    this.keep();
    if (this.saveState() === 'conflict') return;
    if (this.saveState() === 'saved') this.saveState.set('idle');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.save(), 600);
  }

  private content(state: ComposeState): DraftContent {
    const files = state.attachments.filter((a) => a.id && (!a.inline || state.inline.includes(a.contentId!)));
    return {
      to: state.to,
      cc: state.cc,
      bcc: state.bcc,
      subject: state.subject.replace(/[\r\n]+/g, ' '),
      text: state.text,
      html: state.formatted,
      attachmentIds: files.map((a) => a.id!),
      replyToMessageId: state.replyToMessageId,
    };
  }

  private worthKeeping(state: ComposeState): boolean {
    if (state.draftId) return true;
    const written = state.text.trim() !== (this.session.account()?.signature ?? '').trim();
    return written || !!(state.to.length || state.cc.length || state.bcc.length || state.subject || state.attachments.length);
  }

  /** Saves one at a time, each against the revision the last one made. */
  save(force = false): Promise<void> {
    clearTimeout(this.timer);
    this.saving = this.saving.then(() => this.saveNow(force));
    return this.saving;
  }

  private async saveNow(force: boolean): Promise<void> {
    const state = this.state();
    if (!state || this.saveState() === 'conflict' || (!this.dirty && !(force && !state.draftId))) return;
    if (!force && !this.worthKeeping(state)) return;
    this.dirty = false;
    this.saveState.set('saving');
    const content = this.content(state);
    try {
      const draft = state.draftId
        ? await this.api.put<Draft>(`/drafts/${state.draftId}`, { revision: state.revision, content })
        : await this.api.post<Draft>('/drafts', content);
      const now = this.state();
      if (now?.session !== state.session) return;
      this.state.set({ ...now, draftId: draft.id, revision: draft.revision });
      if (!this.dirty) {
        this.saveState.set('saved');
        this.forget();
      } else this.keep();
    } catch (error) {
      if (this.state()?.session !== state.session) return;
      this.dirty = true;
      if (error instanceof ApiError && error.status === 409) this.saveState.set('conflict');
      else if (error instanceof ApiError && error.status === 0) this.saveState.set('offline');
      else {
        this.saveState.set('error');
        this.banner.set({ kind: 'danger', title: 'The draft is not saved.', text: messageOf(error) });
      }
    }
  }

  private flush(): Promise<void> {
    return this.state() && this.dirty ? this.save() : this.saving;
  }

  async close(): Promise<void> {
    await this.flush();
    const state = this.state();
    if (state && this.saveState() === 'offline') this.toasts.show('Not sent. The draft is kept in this browser and saved when the server is back.');
    else if (state?.draftId) this.toasts.show('Draft saved.', { duration: 4000 });
    // An unsaved draft stays open, minimised, so that nothing is lost.
    if (state && this.dirty && this.worthKeeping(state)) return this.size.set('min');
    this.state.set(null);
    this.size.set('floating');
  }

  async discard(): Promise<void> {
    const state = this.state();
    if (!state) return;
    clearTimeout(this.timer);
    this.dirty = false;
    for (const file of state.attachments) file.cancel?.();
    this.state.set(null);
    this.size.set('floating');
    this.forget();
    await this.saving;
    if (state.draftId) {
      try {
        await this.api.delete(`/drafts/${state.draftId}`);
        this.toasts.show('Draft discarded.', { duration: 4000 });
      } catch (error) {
        this.toasts.error(`The draft could not be discarded. ${messageOf(error)}`);
      }
    }
  }

  /** Conflict: keep this text as a draft of its own. */
  async keepAsNew(): Promise<void> {
    const state = this.state();
    if (!state) return;
    this.state.set({ ...state, draftId: null, revision: 0 });
    this.saveState.set('idle');
    this.dirty = true;
    await this.save();
  }

  /** Conflict: take what the server has. */
  async loadOther(): Promise<void> {
    const id = this.state()?.draftId;
    if (!id) return;
    this.dirty = false;
    this.state.set(null);
    this.forget();
    await this.openDraft(id).catch((error) => this.toasts.error(messageOf(error)));
  }

  addFiles(files: File[], inline: boolean, inserted?: (item: FileItem) => void): void {
    const state = this.state();
    if (!state) return;
    for (const file of files) {
      const key = ++this.fileCount;
      const item: FileItem = { key, name: file.name, size: file.size, contentType: file.type, inline, progress: 0 };
      const total = this.state()!.attachments.reduce((sum, a) => sum + (a.error ? 0 : a.size), 0);
      if (total + file.size > MAX_BYTES) {
        this.banner.set({ kind: 'danger', title: `${file.name} is too large.`, text: 'A message is at most 25 MB with its files.' });
        continue;
      }
      const { done, cancel } = this.api.upload<Attachment>(file, inline, (progress) => this.file(key, { progress }));
      item.cancel = cancel;
      this.state.update((s) => s && { ...s, attachments: [...s.attachments, item] });
      done.then(
        (attachment) => {
          const url = inline ? URL.createObjectURL(file) : undefined;
          this.file(key, { ...attachment, progress: undefined, cancel: undefined, url });
          const now = this.state()?.attachments.find((a) => a.key === key);
          if (!now) return;
          inserted?.(now);
          this.changed();
        },
        (error: ApiError) => {
          if (error.code !== 'cancelled') this.file(key, { progress: undefined, error: error.message });
        },
      );
    }
  }

  private file(key: number, change: Partial<FileItem>): void {
    this.state.update((s) => s && { ...s, attachments: s.attachments.map((a) => (a.key === key ? { ...a, ...change } : a)) });
  }

  removeFile(key: number): void {
    const state = this.state();
    const file = state?.attachments.find((a) => a.key === key);
    if (!state || !file) return;
    file.cancel?.();
    this.edit({ attachments: state.attachments.filter((a) => a.key !== key) });
  }

  /** Sends after the person's delay. Nothing is called sent until the server has delivered it. */
  async send(): Promise<void> {
    const state = this.state();
    if (!state || this.sending()) return;
    this.banner.set(null);
    if (!state.to.length && !state.cc.length && !state.bcc.length) return this.banner.set({ kind: 'danger', text: 'Add someone to send it to.' });
    if (state.attachments.some((a) => a.progress !== undefined)) return this.banner.set({ kind: 'warning', text: 'Wait for the files to finish uploading.' });
    if (state.attachments.some((a) => a.error)) return this.banner.set({ kind: 'danger', text: 'Remove the file that did not upload, or add it again.' });
    this.sending.set(true);
    try {
      if (!state.draftId) this.dirty = true;
      await this.save(true);
      const saved = this.state();
      if (!saved || saved.session !== state.session) return;
      if (this.saveState() === 'offline' || !saved.draftId) {
        this.banner.set({ kind: 'warning', title: 'Not sent.', text: `${this.session.computer()} cannot be reached. Your draft is kept; send it when ${this.session.computer()} is back.` });
        return;
      }
      if (this.saveState() === 'conflict') return;
      const seconds = this.session.settings().undoSendSeconds;
      const submission = await this.api.post<Submission>(
        `/drafts/${saved.draftId}/send`,
        { revision: saved.revision, undoSeconds: seconds },
        { 'Idempotency-Key': crypto.randomUUID() },
      );
      this.state.set(null);
      this.size.set('floating');
      this.forget();
      this.follow(submission, seconds);
    } catch (error) {
      this.banner.set(this.refusal(error));
    } finally {
      this.sending.set(false);
    }
  }

  private refusal(error: unknown): Banner {
    if (error instanceof ApiError) {
      const domain = this.session.setup()?.domain;
      const who = error.addresses.join(', ');
      if (error.code === 'not_local_domain')
        return {
          kind: 'danger',
          title: `${who} ${error.addresses.length > 1 ? 'are' : 'is'} outside your home.`,
          text: `This server only sends to addresses ending in @${domain}. Remove ${error.addresses.length > 1 ? 'them' : 'it'} to send.`,
        };
      if (error.code === 'unknown_recipient') return { kind: 'danger', title: `There is no account ${who}.`, text: 'Check the address, or remove it to send.' };
      if (error.status === 0) return { kind: 'warning', title: 'Not sent.', text: 'Your draft is kept. Try again when the server is back.' };
    }
    return { kind: 'danger', title: 'Not sent.', text: messageOf(error) };
  }

  /** Counts down with Undo, then waits for delivery. */
  private follow(submission: Submission, seconds: number): void {
    const end = Date.now() + seconds * 1000;
    let toast = 0;
    let clock: ReturnType<typeof setInterval> | undefined;
    let done = false;
    let checking = false;
    const left = () => Math.max(1, Math.ceil((end - Date.now()) / 1000));
    const words = () => `Sending in ${left()} second${left() === 1 ? '' : 's'}…`;
    const finish = () => {
      done = true;
      clearInterval(clock);
      this.pending.delete(submission.id);
    };
    const check = async () => {
      if (done || checking) return;
      checking = true;
      const now = await this.api.get<Submission>(`/submissions/${submission.id}`).catch(() => null);
      checking = false;
      if (done || !now || now.state === 'pending') return;
      finish();
      if (now.state === 'delivered') {
        this.toasts.forget();
        this.toasts.show('Message sent.', { duration: 5000 });
        for (const listener of this.deliveredListeners) listener(now.messageId ?? null);
      } else if (now.state === 'failed') this.toasts.error(`Not sent. ${now.error ?? ''} It is in your drafts.`);
      else this.toasts.dismiss(toast);
    };
    const undo = async () => {
      try {
        const cancelled = await this.api.delete<Submission>(`/submissions/${submission.id}`);
        finish();
        await this.openDraft(cancelled.draftId!);
        this.toasts.show('Not sent. It is a draft again.', { duration: 4000 });
      } catch (error) {
        this.toasts.error(error instanceof ApiError && error.code === 'already_sent' ? 'It has already been sent.' : `It could not be stopped. ${messageOf(error)}`);
      }
    };
    this.pending.set(submission.id, () => void check());
    if (seconds) toast = this.toasts.undoable(words(), () => void undo(), 0);
    clock = setInterval(() => {
      if (Date.now() < end) return this.toasts.update(toast, words());
      this.toasts.update(toast, 'Sending…');
      void check();
    }, 500);
    if (!seconds) void check();
  }

  private backupKey(): string {
    return BACKUP + this.session.account()?.id;
  }

  private keep(): void {
    const state = this.state();
    if (!state || !this.worthKeeping(state)) return;
    const { draftId, revision, replyToMessageId } = state;
    try {
      localStorage.setItem(this.backupKey(), JSON.stringify({ draftId, revision, replyToMessageId, content: this.content(state) }));
    } catch {
      // A full or closed store only means no copy here.
    }
  }

  private forget(): void {
    localStorage.removeItem(this.backupKey());
  }

  /** After a reload while the server was away: the words come back and are saved. */
  restore(): void {
    const stored = localStorage.getItem(this.backupKey());
    if (!stored || this.state()) return;
    try {
      const { draftId, revision, content } = JSON.parse(stored) as { draftId: string | null; revision: number; content: DraftContent };
      this.show({
        ...this.blank(),
        draftId,
        revision,
        to: content.to ?? [],
        cc: content.cc ?? [],
        bcc: content.bcc ?? [],
        subject: content.subject ?? '',
        text: content.text ?? '',
        formatted: content.html ?? null,
        html: content.html || textToHtml(content.text ?? ''),
        replyToMessageId: content.replyToMessageId ?? null,
        heading: content.subject || 'New message',
      });
      this.changed();
    } catch {
      this.forget();
    }
  }
}

const unique = (list: string[]) => [...new Map(list.map((a) => [a.toLowerCase(), a])).values()];
const prefixed = (prefix: string, subject: string) => (subject.toLowerCase().startsWith(prefix.toLowerCase()) ? subject : `${prefix} ${subject}`);
