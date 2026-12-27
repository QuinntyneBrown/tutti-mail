import manifest from './manifest.json' with { type: 'json' };

export const screens = manifest.screens;
export const examples = screens.flatMap((screen) => screen.states.map((state) => ({ ...screen, state })));

export function pathFor(id, state = 'default') {
  const screen = screens.find((s) => s.id === id);
  if (!screen?.states.includes(state)) throw new Error(`Unknown mock ${id}/${state}`);
  return `${screen.kind}s/${id}/${state}.html`;
}

export function mockURL(id, state = 'default', theme = 'light') {
  const url = new URL(pathFor(id, state), import.meta.url);
  url.search = new URLSearchParams({ theme, chrome: '0' });
  return url.href;
}
