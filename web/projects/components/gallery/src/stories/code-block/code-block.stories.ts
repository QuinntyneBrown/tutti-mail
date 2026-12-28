import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
} from '@angular/core';
import { CodeBlock, CODE_BLOCK_WRITE, InlineCode } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-code-block-story',
  imports: [CodeBlock, InlineCode],
  templateUrl: './code-block.stories.html',
  styleUrl: './code-block.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      // The browser's clipboard, except in the two stories that show how a copy ends without being asked.
      provide: CODE_BLOCK_WRITE,
      useFactory: () => {
        const story = inject(CodeBlockStory);
        const browser = inject(CODE_BLOCK_WRITE, { skipSelf: true });
        return (text: string) => {
          if (story.story() === 'state-copied') return Promise.resolve();
          if (story.story() === 'state-failed') return Promise.reject(new Error('Refused'));
          return browser(text);
        };
      },
    },
  ],
})
export default class CodeBlockStory {
  readonly story = input.required<string>();

  protected readonly address = 'mail.home.arpa';
  protected readonly command =
    'curl --fail --header "Authorization: Bearer $TUTTI_TOKEN" "mail.home.arpa/api/v1/messages?folder=inbox"';
  protected readonly lines = 'mkdir mail\ncd mail';

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    // A copied or failed story presses its own button; it goes back to "Copy" after a few seconds, as it does in use.
    afterNextRender(() => {
      if (this.story() === 'state-copied' || this.story() === 'state-failed') host.querySelector('button')?.click();
    });
  }

  protected shows(variant: string): boolean {
    const story = this.story();
    return story === variant || story === 'all';
  }
}
