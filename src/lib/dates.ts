import type { TFunction } from 'i18next';

const pad = (n: number) => String(n).padStart(2, '0');

export function formatTime(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function formatDate(d: Date, t: TFunction, now: Date = new Date()): string {
  const months = t('time.months', { returnObjects: true }) as unknown as string[];
  const base = `${d.getDate()} ${months[d.getMonth()] ?? ''}`;
  return d.getFullYear() === now.getFullYear() ? base : `${base} ${d.getFullYear()}`;
}

/** "just now", "5 min ago", "2 hours ago", "yesterday at 14:30", "12 Dec at 09:05". */
export function formatRelative(iso: string, t: TFunction, now: Date = new Date()): string {
  const d = new Date(iso);
  const diffMin = Math.floor((now.getTime() - d.getTime()) / 60000);
  if (diffMin < 1) return t('time.justNow');
  if (diffMin < 60) return t('time.minutesAgo', { count: diffMin });
  if (sameDay(d, now) && diffMin < 12 * 60) return t('time.hoursAgo', { count: Math.floor(diffMin / 60) });
  if (sameDay(d, now)) return t('time.onDate', { date: t('time.today').toLowerCase(), time: formatTime(d) });
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, yesterday)) return t('time.yesterdayAt', { time: formatTime(d) });
  return t('time.onDate', { date: formatDate(d, t, now), time: formatTime(d) });
}

/** An absolute moment, past or future: "today at 17:20", "16 Dec at 09:05". Use for expiries. */
export function formatAt(iso: string, t: TFunction, now: Date = new Date()): string {
  const d = new Date(iso);
  const date = sameDay(d, now) ? t('time.today').toLowerCase() : formatDate(d, t, now);
  return t('time.onDate', { date, time: formatTime(d) });
}

/** Local calendar day key, e.g. "2026-12-15". */
export function dayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** "Today", "Yesterday" or "12 Dec". */
export function dayLabel(iso: string, t: TFunction, now: Date = new Date()): string {
  const key = dayKey(iso);
  if (key === dayKey(now.toISOString())) return t('time.today');
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  if (key === dayKey(y.toISOString())) return t('time.yesterday');
  return formatDate(new Date(iso), t, now);
}
