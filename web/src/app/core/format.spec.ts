import { group, initials, shortTime, size, tone } from './format';

describe('format', () => {
  const now = new Date(2026, 11, 27, 9, 0);

  it('says when in the words of the design', () => {
    expect(shortTime(new Date(2026, 11, 26, 23, 59), now)).toBe('Yesterday');
    expect(shortTime(new Date(2025, 11, 18), now)).toContain('2025');
    expect(group(new Date(2026, 11, 27, 0, 1).getTime(), now)).toBe('Today');
    expect(group(new Date(2026, 11, 22).getTime(), now)).toBe('Earlier this week');
    expect(group(new Date(2026, 11, 1).getTime(), now)).toBe('Earlier');
  });

  it('gives each person initials and a steady colour', () => {
    expect(initials('Sam Okafor')).toBe('SO');
    expect(tone('SAM@home.arpa')).toBe(tone('sam@home.arpa'));
    expect(size(219_136)).toBe('214 KB');
  });
});
