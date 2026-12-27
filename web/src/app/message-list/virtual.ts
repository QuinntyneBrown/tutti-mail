// Which of many rows to draw: fixed heights, so positions are sums and finding one is a binary search.
export function offsets(heights: readonly number[]): Float64Array {
  const at = new Float64Array(heights.length + 1);
  for (let i = 0; i < heights.length; i++) at[i + 1] = at[i] + heights[i];
  return at;
}

/** The index of the item covering a position. */
export function indexAt(at: Float64Array, position: number): number {
  let low = 0;
  let high = at.length - 2;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (at[middle] <= position) low = middle;
    else high = middle - 1;
  }
  return Math.max(0, low);
}
