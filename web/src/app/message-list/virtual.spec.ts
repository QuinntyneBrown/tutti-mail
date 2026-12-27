import { indexAt, offsets } from './virtual';

describe('the virtual list', () => {
  it('finds the row at a position among 50,000', () => {
    const at = offsets(new Array(50_000).fill(88));
    expect(indexAt(at, 0)).toBe(0);
    expect(indexAt(at, 88 * 40_000 + 1)).toBe(40_000);
    expect(indexAt(at, 1e12)).toBe(49_999);
    expect(indexAt(offsets([]), 10)).toBe(0);
  });
});
