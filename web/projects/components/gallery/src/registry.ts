// One entry for each component with stories. A story is addressed as ?story=<id>/<name>, where <name> is a
// variant from stories.json, or state-<name> for one of its states. Add &theme=dark for the Night theme.
import type { Type } from '@angular/core';

export interface StoryModule {
  /** Takes the input `story` and draws the story of that name. */
  readonly default: Type<unknown>;
  readonly stories: { readonly variants: readonly string[]; readonly states: readonly string[] };
}

export const registry: Readonly<Record<string, () => Promise<StoryModule>>> = {
  'avatar': () => import('./stories/avatar/avatar.stories'),
  'badge': () => import('./stories/badge/badge.stories'),
  'button': () => import('./stories/button/button.stories'),
  'button-group': () => import('./stories/button-group/button-group.stories'),
  'card': () => import('./stories/card/card.stories'),
  'checkbox': () => import('./stories/checkbox/checkbox.stories'),
  'chip': () => import('./stories/chip/chip.stories'),
  'code-block': () => import('./stories/code-block/code-block.stories'),
  'combobox': () => import('./stories/combobox/combobox.stories'),
  'container': () => import('./stories/container/container.stories'),
  'description-list': () => import('./stories/description-list/description-list.stories'),
  'dialog': () => import('./stories/dialog/dialog.stories'),
  'divider': () => import('./stories/divider/divider.stories'),
  'form-field': () => import('./stories/form-field/form-field.stories'),
  'form-layout': () => import('./stories/form-layout/form-layout.stories'),
  'icon': () => import('./stories/icon/icon.stories'),
  'inline-message': () => import('./stories/inline-message/inline-message.stories'),
  'link': () => import('./stories/link/link.stories'),
  'list': () => import('./stories/list/list.stories'),
  'menu': () => import('./stories/menu/menu.stories'),
  'popover': () => import('./stories/popover/popover.stories'),
  'progress-bar': () => import('./stories/progress-bar/progress-bar.stories'),
  'radio-group': () => import('./stories/radio-group/radio-group.stories'),
  'search': () => import('./stories/search/search.stories'),
  'select': () => import('./stories/select/select.stories'),
  'setting': () => import('./stories/setting/setting.stories'),
  'file-upload': () => import('./stories/file-upload/file-upload.stories'),
  'shortcut': () => import('./stories/shortcut/shortcut.stories'),
  'skeleton': () => import('./stories/skeleton/skeleton.stories'),
  'skip-link': () => import('./stories/skip-link/skip-link.stories'),
  'spinner': () => import('./stories/spinner/spinner.stories'),
  'switch': () => import('./stories/switch/switch.stories'),
  'text-field': () => import('./stories/text-field/text-field.stories'),
  'textarea': () => import('./stories/textarea/textarea.stories'),
  'tooltip': () => import('./stories/tooltip/tooltip.stories'),
};

export const storyNames = ({ stories }: StoryModule): string[] => [
  ...stories.variants,
  ...stories.states.map((state) => `state-${state}`),
];
