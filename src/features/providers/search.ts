import { CATEGORIES, type CountryCode, type DirectoryProvider, type ProviderCategory } from './types';

/** Country names customers may type, in every app language. */
const COUNTRY_WORDS: Record<CountryCode, string[]> = {
  TZ: ['tanzania', 'tz', 'bongo'],
  KE: ['kenya', 'ke'],
  UG: ['uganda', 'ug'],
  RW: ['rwanda', 'rw'],
};
const CATEGORY_WORDS: Record<ProviderCategory, string[]> = {
  MOBILE_MONEY: ['mobile money', 'wallet', 'pesa'],
  BANK: ['bank', 'benki'],
  MICROFINANCE: ['microfinance', 'mfb', 'benki'],
};

/** Lower case, no accents, `&` → `and`, punctuation → spaces. "M-PESA" and "m pesa" both become "m pesa". */
export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
const compact = (s: string) => s.replace(/ /g, '');

type Indexed = { p: DirectoryProvider; words: string; packed: string; name: string; aliases: string[] };
const cache = new WeakMap<DirectoryProvider[], Indexed[]>();

function index(list: DirectoryProvider[]): Indexed[] {
  let idx = cache.get(list);
  if (!idx) {
    idx = list.map((p) => {
      const parts = [p.displayName, p.officialName, ...p.aliases, ...COUNTRY_WORDS[p.country], ...CATEGORY_WORDS[p.category]].map(normalize);
      const words = ` ${parts.join(' ')} `;
      return { p, words, packed: compact(parts.join('|')), name: normalize(p.displayName), aliases: p.aliases.map((a) => compact(normalize(a))) };
    });
    cache.set(list, idx);
  }
  return idx;
}

export type SearchOptions = { category?: ProviderCategory | 'ALL'; country?: CountryCode | 'ALL'; preferCountry?: CountryCode };

/**
 * Instant, partial, typo-light search over the directory. Every word typed must appear somewhere in the
 * provider's names, aliases, country or category ("kcb" → KCB Kenya and KCB Tanzania; "mpesa" → every
 * M-PESA). Ranked: name starts with the query, then exact brand alias, then word prefix, then anywhere.
 */
export function searchProviders(list: DirectoryProvider[], query: string, opts: SearchOptions = {}): DirectoryProvider[] {
  const q = normalize(query);
  const inScope = (p: DirectoryProvider) =>
    (!opts.category || opts.category === 'ALL' || p.category === opts.category) && (!opts.country || opts.country === 'ALL' || p.country === opts.country);
  if (!q) return list.filter(inScope).sort(byName);
  const tokens = q.split(' ');
  const qPacked = compact(q);
  const scored: { p: DirectoryProvider; score: number }[] = [];
  for (const it of index(list)) {
    if (!inScope(it.p)) continue;
    const all = tokens.every((t) => it.words.includes(t) || it.packed.includes(t)) || it.packed.includes(qPacked);
    if (!all) continue;
    // Match quality first, then the customer's chosen country, then popularity.
    let tier = 1;
    if (compact(it.name).startsWith(qPacked)) tier = 4;
    else if (it.aliases.includes(qPacked)) tier = 3;
    else if (it.words.includes(` ${tokens[0]}`)) tier = 2;
    let score = tier * 100;
    if (opts.preferCountry && it.p.country === opts.preferCountry) score += 50;
    if (it.p.popularRank) score += Math.max(0, 30 - it.p.popularRank);
    scored.push({ p: it.p, score });
  }
  return scored.sort((a, b) => b.score - a.score || byName(a.p, b.p)).map((s) => s.p);
}

export function popularProviders(list: DirectoryProvider[], country: CountryCode, category: ProviderCategory | 'ALL' = 'ALL'): DirectoryProvider[] {
  return list
    .filter((p) => p.country === country && p.popularRank !== undefined && (category === 'ALL' || p.category === category))
    .sort((a, b) => (a.popularRank ?? 0) - (b.popularRank ?? 0));
}

export function countByCategory(list: DirectoryProvider[], country: CountryCode): Record<ProviderCategory | 'ALL', number> {
  const inCountry = list.filter((p) => p.country === country);
  const out = { ALL: inCountry.length } as Record<ProviderCategory | 'ALL', number>;
  for (const c of CATEGORIES) out[c] = inCountry.filter((p) => p.category === c).length;
  return out;
}

const byName = (a: DirectoryProvider, b: DirectoryProvider) => a.displayName.localeCompare(b.displayName);
