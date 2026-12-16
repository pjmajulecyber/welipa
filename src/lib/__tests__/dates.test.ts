import i18n from '@/i18n';
import { formatAt, formatRelative } from '@/lib/dates';

beforeAll(async () => {
  await i18n.changeLanguage('en');
});

describe('dates', () => {
  const now = new Date(2026, 11, 16, 15, 0);
  const t = i18n.t.bind(i18n);

  it('formats an expiry later today as an absolute time, not "just now"', () => {
    const later = new Date(2026, 11, 16, 15, 20).toISOString();
    expect(formatAt(later, t, now)).toBe('today at 15:20');
    expect(formatRelative(new Date(2026, 11, 16, 14, 55).toISOString(), t, now)).toBe('5 min ago');
  });

  it('formats an expiry on another day with its date', () => {
    expect(formatAt(new Date(2026, 11, 18, 9, 5).toISOString(), t, now)).toBe('18 Dec at 09:05');
  });
});
