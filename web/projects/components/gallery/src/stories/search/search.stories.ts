import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import { ChipRemove, Search, type SearchLookup } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

const matches = [
  { label: 'Sam Okafor', query: 'from:sam@home.arpa' },
  { label: 'Search for Sam', query: 'Sam' },
];
const long = Array.from({ length: 12 }, (_, i) => ({
  label: 'Subject ' + (i + 1) + ' ' + 'long'.repeat(20), query: 'subject:' + (i + 1),
}));

@Component({
  selector: 'gallery-search-story',
  imports: [Search, ChipRemove],
  templateUrl: './search.stories.html',
  styleUrl: './search.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class SearchStory {
  readonly story = input.required<string>();
  protected readonly query = linkedSignal<string>(() =>
    ['filter', 'state-no-results'].includes(this.story()) ? 'from:sam' : 'Sam');
  protected readonly open = computed(() =>
    ['suggestions', 'state-open', 'state-no-results', 'state-loading', 'state-long'].includes(this.story()));
  protected readonly items = computed(() => {
    if (this.story() === 'state-long') return long;
    return this.story() === 'state-no-results' ? [] : matches;
  });

  protected lookup(request: SearchLookup): void {
    const term = request.query.trim().toLowerCase();
    request.respond([...matches, { label: 'From', query: 'from:' }]
      .filter(item => (item.label + ' ' + item.query).toLowerCase().includes(term)));
  }
}
