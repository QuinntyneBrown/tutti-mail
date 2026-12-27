import { NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DOCUMENT, inject, InjectionToken, resource, type Type } from '@angular/core';
import { registry, storyNames } from '../registry';

/** The query string that names the story and theme. */
export const GALLERY_ADDRESS = new InjectionToken<string>('gallery address', {
  factory: () => inject(DOCUMENT).location.search,
});

type Page =
  | { readonly story: Type<unknown>; readonly name: string; readonly title: string }
  | { readonly list: readonly { id: string; names: string[] }[] }
  | { readonly story: null; readonly list?: undefined };

@Component({
  selector: 'gallery-root',
  imports: [NgComponentOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly address = new URLSearchParams(inject(GALLERY_ADDRESS));
  protected readonly page = resource({ loader: () => this.load() });

  constructor() {
    inject(DOCUMENT).documentElement.dataset['theme'] = this.address.get('theme') === 'dark' ? 'dark' : 'light';
  }

  private async load(): Promise<Page> {
    const story = this.address.get('story');
    if (story === null) {
      const list = Object.entries(registry).map(async ([id, load]) => ({ id, names: storyNames(await load()) }));
      return { list: await Promise.all(list) };
    }
    const [id, name] = story.split('/');
    if (!Object.hasOwn(registry, id)) return { story: null };
    const module = await registry[id]();
    return storyNames(module).includes(name) ? { story: module.default, name, title: story } : { story: null };
  }
}
