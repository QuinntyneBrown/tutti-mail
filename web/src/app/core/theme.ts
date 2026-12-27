import { effect, inject, Injectable } from '@angular/core';
import { SessionStore } from './session';

/** Applies the chosen theme, and remembers it here so that the next page load paints it first (theme.js). */
@Injectable({ providedIn: 'root' })
export class Theme {
  private readonly session = inject(SessionStore);

  constructor() {
    effect(() => {
      const theme = this.session.account()?.settings.theme;
      if (!theme) return;
      if (theme === 'system') {
        delete document.documentElement.dataset['theme'];
        localStorage.removeItem('tutti-mail.theme');
      } else {
        document.documentElement.dataset['theme'] = theme;
        localStorage.setItem('tutti-mail.theme', theme);
      }
    });
  }
}
