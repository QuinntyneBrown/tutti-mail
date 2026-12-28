import { ChangeDetectorRef, Component, computed, effect, inject, signal, untracked, ViewEncapsulation } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { Compose } from '../core/compose';
import { Commands } from '../core/commands';
import { LiveEvents } from '../core/events';
import { LabelStore } from '../core/labels';
import { MailStore } from '../core/mail';
import { SessionStore } from '../core/session';
import { Threads } from '../core/threads';
import { Theme } from '../core/theme';
import { Toasts } from '../core/toast';
import { Ui } from '../core/ui';
import { Composer } from '../composer/composer';
import { Icon } from '../icon/icon';
import { LabelDialog } from '../label-dialog/label-dialog';
import { Palette } from '../palette/palette';
import { ShortcutSheet } from '../shortcut-sheet/shortcut-sheet';
import { Sidebar } from '../sidebar/sidebar';
import { Topbar } from '../topbar/topbar';
import { shortcut } from './shortcuts';

/** Everything a signed-in person sees: the chrome, the view, and what floats over it. */
@Component({
  selector: 'app-shell',
  imports: [Composer, Icon, LabelDialog, Palette, RouterOutlet, ShortcutSheet, Sidebar, Topbar],
  templateUrl: './app-shell.html',
  styleUrl: './app-shell.scss',
  encapsulation: ViewEncapsulation.None,
  host: { '(document:keydown)': 'key($event)' },
})
export class AppShell {
  readonly ui = inject(Ui);
  readonly compose = inject(Compose);
  private readonly view = inject(ChangeDetectorRef);
  private readonly session = inject(SessionStore);
  private readonly mail = inject(MailStore);
  private readonly threads = inject(Threads);
  private readonly labels = inject(LabelStore);
  private readonly events = inject(LiveEvents);
  private readonly toasts = inject(Toasts);
  private readonly router = inject(Router);
  /** Created with the shell, so that the theme is applied while signed in. */
  protected readonly theme = inject(Theme);
  protected readonly commands = inject(Commands);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  readonly page = computed(() => /^\/(settings|labels|people|apps|connect)\b/.test(this.url()));
  readonly reading = computed(() => !this.page() && !!this.threads.openId());
  /** With nothing in the list there is nothing to read, so the list has the room. */
  readonly solo = computed(() => !this.page() && !this.reading() && this.mail.loaded() && !this.mail.rows().length);
  readonly compact = computed(() => this.session.settings().density === 'compact');
  readonly writing = computed(() => this.compose.isOpen());
  private leader = '';
  private leaderTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    this.events.start();
    void this.labels.load().catch(() => {});
    this.compose.restore();
    effect(() => {
      this.url();
      untracked(() => this.ui.drawer.set(false));
    });
  }

  key(event: KeyboardEvent): void {
    if (event.defaultPrevented) return;
    const mod = event.metaKey || event.ctrlKey;
    if (mod && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.ui.overlay.set('palette');
      return;
    }
    if (document.querySelector('dialog:modal')) return;
    const target = event.target as HTMLElement;
    if (event.key === 'Escape') return this.escape(target);
    if (mod || event.altKey || !this.session.settings().keyboardShortcuts) return;
    if (target.closest('input, textarea, select, [contenteditable="true"], .composer, [popover]')) return;

    // Arrows belong to the list only from the list itself, or from nowhere; elsewhere they scroll.
    if (event.key.startsWith('Arrow') && (event.shiftKey || !(target === document.body || target.closest('.row__link')))) return;

    const leader = this.leader;
    this.leader = '';
    clearTimeout(this.leaderTimer);
    if (!leader && event.key === 'g') {
      this.leader = 'g';
      this.leaderTimer = setTimeout(() => (this.leader = ''), 1500);
      return;
    }
    const run = shortcut(leader, event.key, this.ui, this.toasts, this.page());
    if (!run) return;
    // Enter on a focused button or link does what it says.
    if (event.key === 'Enter' && target.closest('a, button')) return;
    event.preventDefault();
    const moved = this.ui.moved();
    run();
    // A following Enter uses the focused link, even if it arrives before the next frame.
    if (this.ui.moved() !== moved) this.view.detectChanges();
  }

  private escape(target: HTMLElement): void {
    if (this.ui.drawer()) return this.ui.drawer.set(false);
    if (target.closest('.composer, [popover]')) return;
    if (this.threads.openId()) return this.ui.back();
    if (this.ui.selection().size || this.ui.cursor()) {
      this.ui.clear();
      (document.activeElement as HTMLElement | null)?.blur();
    } else if (this.page()) void this.router.navigateByUrl('/inbox');
  }

  skip(): void {
    document.getElementById('main')?.focus();
  }
}
