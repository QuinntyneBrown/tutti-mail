import { patched, removes } from './mail';
import type { Row } from './rows';

describe('what an action does to the list', () => {
  it('takes rows out only of views they no longer belong to', () => {
    expect(removes('archive', { name: 'inbox' })).toBe(true);
    expect(removes('archive', { name: 'label', labelId: 'x' })).toBe(false);
    expect(removes('bin', { name: 'bin' })).toBe(false);
    expect(removes('removeLabel', { name: 'label', labelId: 'x' }, 'x')).toBe(true);
  });

  it('changes a row as the server will', () => {
    const row = { labels: ['inbox'], unread: true } as Row;
    expect(patched(row, 'star').labels).toContain('starred');
    expect(patched(row, 'markRead').unread).toBe(false);
  });
});
