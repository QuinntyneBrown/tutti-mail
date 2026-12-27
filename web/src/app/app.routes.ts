import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes, UrlMatcher, UrlSegment } from '@angular/router';
import { SessionStore } from './core/session';

/** `/inbox`, `/inbox/c/:id` and the rest are one route, so that opening a conversation keeps the list. */
const views: UrlMatcher = (segments: UrlSegment[]) => {
  const [view, ...rest] = segments;
  if (!view || !/^(inbox|starred|sent|drafts|all|spam|bin|label|search)$/.test(view.path)) return null;
  const params: Record<string, UrlSegment> = { view };
  if (view.path === 'label') {
    if (!rest.length) return null;
    params['labelId'] = rest.shift()!;
  }
  if (rest.length === 2 && rest[0].path === 'c') params['conversationId'] = rest[1];
  else if (rest.length) return null;
  return { consumed: segments, posParams: params };
};

const gate = (wanted: 'setup' | 'signin' | 'app'): CanActivateFn => async () => {
  const session = inject(SessionStore);
  const router = inject(Router);
  await session.start().catch(() => {});
  if (!session.setup()) return true;
  const where = !session.setup()!.initialized ? 'setup' : session.account() ? 'app' : 'signin';
  // Setup stays on screen after it creates the owner, to show what other computers need.
  if (where === wanted || (wanted === 'setup' && where === 'app' && router.url === '/setup')) return true;
  return router.parseUrl(where === 'app' ? '/inbox' : `/${where}`);
};

const owner: CanActivateFn = () => inject(SessionStore).account()?.role === 'owner' || inject(Router).parseUrl('/inbox');

export const routes: Routes = [
  { path: 'setup', title: 'Set up · Tutti Mail', canActivate: [gate('setup')], loadComponent: () => import('./setup/setup').then((m) => m.Setup) },
  { path: 'signin', title: 'Sign in · Tutti Mail', canActivate: [gate('signin')], loadComponent: () => import('./sign-in/sign-in').then((m) => m.SignIn) },
  {
    path: '',
    canActivate: [gate('app')],
    loadComponent: () => import('./app-shell/app-shell').then((m) => m.AppShell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inbox' },
      { matcher: views, loadComponent: () => import('./mail-view/mail-view').then((m) => m.MailView) },
      {
        path: '',
        loadComponent: () => import('./settings/settings').then((m) => m.Settings),
        children: [
          { path: 'settings', pathMatch: 'full', redirectTo: 'settings/profile' },
          { path: 'settings/profile', loadComponent: () => import('./settings-profile/settings-profile').then((m) => m.SettingsProfile) },
          { path: 'settings/appearance', loadComponent: () => import('./settings-appearance/settings-appearance').then((m) => m.SettingsAppearance) },
          { path: 'settings/mail', loadComponent: () => import('./settings-mail/settings-mail').then((m) => m.SettingsMail) },
          { path: 'settings/notifications', loadComponent: () => import('./settings-notifications/settings-notifications').then((m) => m.SettingsNotifications) },
          { path: 'labels', loadComponent: () => import('./labels-page/labels-page').then((m) => m.LabelsPage) },
          { path: 'people', canActivate: [owner], loadComponent: () => import('./people-page/people-page').then((m) => m.PeoplePage) },
          { path: 'apps', loadComponent: () => import('./apps-page/apps-page').then((m) => m.AppsPage) },
          { path: 'connect', loadComponent: () => import('./connect-page/connect-page').then((m) => m.ConnectPage) },
        ],
      },
    ],
  },
  { path: '**', redirectTo: 'inbox' },
];
