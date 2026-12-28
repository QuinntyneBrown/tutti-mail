import { LABEL_COLOURS, type Address } from './types';

const DAY = 86_400_000;
const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
/** Whole calendar days before now, in the person's own time. */
const daysAgo = (date: Date, now: Date) => Math.round((startOfDay(now) - startOfDay(date)) / DAY);

const clock = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });
const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
const day = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const year = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const full = new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeStyle: 'short' });

/** 07:12 today, Yesterday, a weekday within a week, then Dec 18, then 18 Dec 2025. */
export function shortTime(value: string | number | Date, now = new Date()): string {
  const date = new Date(value);
  const days = daysAgo(date, now);
  if (days <= 0) return clock.format(date);
  if (days === 1) return 'Yesterday';
  if (days < 7) return weekday.format(date);
  return date.getFullYear() === now.getFullYear() ? day.format(date) : year.format(date);
}

/** In a list under day headings, yesterday's rows say the hour: the heading has said the day. */
export function rowTime(value: string | number | Date, grouped: boolean, now = new Date()): string {
  const date = new Date(value);
  return grouped && daysAgo(date, now) === 1 ? clock.format(date) : shortTime(date, now);
}

export const longTime = (value: string | number | Date, now = new Date()): string => {
  const date = new Date(value);
  const days = daysAgo(date, now);
  const at = clock.format(date);
  if (days <= 0) return `Today, ${at}`;
  if (days === 1) return `Yesterday, ${at}`;
  return `${shortTime(date, now)}, ${at}`;
};

export const fullTime = (value: string | number | Date): string => full.format(new Date(value));
export const clockTime = (value: Date): string => clock.format(value);
export const dayMonth = (value: string | number | Date): string => year.format(new Date(value));

export function group(value: number, now = new Date()): string {
  const days = daysAgo(new Date(value), now);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return days < 7 ? 'Earlier this week' : 'Earlier';
}

export const nameOf = (who: Address): string => who.name?.trim() || who.address;

export const initials = (name: string): string =>
  name
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => [...word][0].toUpperCase())
    .join('');

/** A stable colour for an address, from the label colours. */
export function tone(address: string): string {
  let hash = 0;
  for (const c of address.toLowerCase()) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return LABEL_COLOURS[hash % LABEL_COLOURS.length];
}

export function size(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export const fileIcon = (name: string, type: string): 'image' | 'file-spreadsheet' | 'file-text' | 'file' => {
  if (type.startsWith('image/')) return 'image';
  if (/\.(csv|xlsx?|ods|tsv)$/i.test(name)) return 'file-spreadsheet';
  if (type.startsWith('text/') || /\.(pdf|docx?|md|txt|odt)$/i.test(name)) return 'file-text';
  return 'file';
};

export const reducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
