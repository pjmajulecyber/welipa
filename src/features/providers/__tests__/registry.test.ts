import fs from 'fs';
import path from 'path';

import { providerLogos } from '@/assets/optionalAssets';

import { ALL_PROVIDERS, LISTED_PROVIDERS, REGISTRY, findProvider } from '../registry';
import { pendingProviders } from '../registry/pending';
import { countByCategory, normalize, popularProviders, searchProviders } from '../search';
import { canConnect, discoveryStatus, withBackendProviders } from '../status';
import { CATEGORIES, COUNTRIES, type CountryCode, type DirectoryProvider, type ProviderCategory } from '../types';

const ids = (l: DirectoryProvider[]) => l.map((p) => p.id);

describe('registry integrity', () => {
  it('has unique, country-specific ids', () => {
    const all = [...ALL_PROVIDERS, ...pendingProviders];
    expect(new Set(ids(all)).size).toBe(all.length);
    for (const p of all) expect(p.id.endsWith(`-${p.country.toLowerCase()}`)).toBe(true);
  });

  it('files every provider under its own country and category', () => {
    for (const c of COUNTRIES) for (const cat of CATEGORIES) for (const p of REGISTRY[c][cat]) expect([p.country, p.category]).toEqual([c, cat]);
  });

  it('lists only verified providers, except preserved ones that explain what is unconfirmed', () => {
    for (const p of LISTED_PROVIDERS) {
      if (p.verification.status === 'AWAITING_CONFIRMATION') expect(p.note?.length).toBeGreaterThan(0);
      expect(p.verification.source.length).toBeGreaterThan(0);
      if (p.verification.status !== 'AWAITING_CONFIRMATION') expect(p.verification.verifiedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    for (const p of pendingProviders) expect(LISTED_PROVIDERS).not.toContain(p);
  });

  it('never marks a provider transaction-enabled because it is in the directory', () => {
    for (const p of ALL_PROVIDERS) {
      expect(p.integration).not.toBe('TRANSACTION_ENABLED');
      expect(p.capabilities).toEqual([]);
    }
  });

  it('keeps KCB Kenya and KCB Tanzania as separate institutions', () => {
    expect(findProvider('kcb-ke')?.currencies).toEqual(['KES']);
    expect(findProvider('kcb-tz')?.currencies).toEqual(['TZS']);
  });

  it('preserves the Tanzanian providers', () => {
    for (const id of ['airtel-tz', 'mpesa-tz', 'halopesa-tz', 'mixx-tz', 'crdb-tz', 'nmb-tz', 'absa-tz', 'nbc-tz', 'dtb-tz', 'selcom-tz']) expect(findProvider(id)).toBeDefined();
  });

  it('holds the CBK-licensed Kenyan banks and microfinance banks', () => {
    expect(REGISTRY.KE.BANK.length).toBe(39);
    expect(REGISTRY.KE.MICROFINANCE.length).toBe(14);
    for (const p of [...REGISTRY.KE.BANK, ...REGISTRY.KE.MICROFINANCE]) expect(p.verification.status).toBe('REGULATOR_VERIFIED');
  });
});

describe('filters', () => {
  it('Kenya: mobile money, banks and microfinance are kept apart', () => {
    const mm = searchProviders(LISTED_PROVIDERS, '', { country: 'KE', category: 'MOBILE_MONEY' });
    expect(ids(mm)).toEqual(expect.arrayContaining(['mpesa-ke', 'airtel-ke']));
    expect(mm.every((p) => p.category === 'MOBILE_MONEY' && p.country === 'KE')).toBe(true);
    const banks = searchProviders(LISTED_PROVIDERS, '', { country: 'KE', category: 'BANK' });
    expect(ids(banks)).toEqual(expect.arrayContaining(['kcb-ke', 'equity-ke', 'coop-ke']));
    expect(banks.some((p) => p.category !== 'BANK')).toBe(false);
    const mfb = searchProviders(LISTED_PROVIDERS, '', { country: 'KE', category: 'MICROFINANCE' });
    expect(ids(mfb)).toEqual(expect.arrayContaining(['faulu-mfb-ke', 'kwft-mfb-ke']));
    expect(mfb.some((p) => p.category !== 'MICROFINANCE')).toBe(false);
  });

  it('counts per category add up', () => {
    const c = countByCategory(LISTED_PROVIDERS, 'KE');
    expect(c.ALL).toBe(c.MOBILE_MONEY + c.BANK + c.MICROFINANCE);
  });

  it('puts popular providers first, in rank order', () => {
    expect(ids(popularProviders(LISTED_PROVIDERS, 'KE')).slice(0, 3)).toEqual(['mpesa-ke', 'kcb-ke', 'equity-ke']);
    expect(ids(popularProviders(LISTED_PROVIDERS, 'TZ'))[0]).toBe('mpesa-tz');
  });
});

describe('search', () => {
  const s = (q: string, preferCountry?: CountryCode) => ids(searchProviders(LISTED_PROVIDERS, q, { preferCountry }));

  it('normalises case, accents and punctuation', () => {
    expect(normalize('M-PESA  Équity & Co')).toBe('m pesa equity and co');
  });

  it('finds partial names', () => {
    expect(s('equ')[0]).toBe('equity-ke');
    expect(s('Equity')).toContain('equity-ke');
    expect(s('stan')).toEqual(expect.arrayContaining(['stanbic-ke', 'stanchart-ke']));
  });

  it('returns the same brand in every country, preferred country first', () => {
    expect(s('KCB')).toEqual(expect.arrayContaining(['kcb-ke', 'kcb-tz']));
    expect(s('kcb', 'TZ')[0]).toBe('kcb-tz');
    expect(s('M-Pesa')).toEqual(expect.arrayContaining(['mpesa-ke', 'mpesa-tz']));
    expect(s('mpesa')).toEqual(expect.arrayContaining(['mpesa-ke', 'mpesa-tz']));
    expect(s('airtel')).toEqual(expect.arrayContaining(['airtel-ke', 'airtel-tz', 'airtel-ug']));
  });

  it('matches by country and category words', () => {
    const kenyaBanks = searchProviders(LISTED_PROVIDERS, 'kenya bank');
    expect(kenyaBanks.length).toBeGreaterThan(30);
    // KCB Tanzania also matches: its brand is "Kenya Commercial Bank".
    expect(kenyaBanks.every((p) => p.country === 'KE' || p.aliases.some((a) => a.includes('kenya')))).toBe(true);
    expect(kenyaBanks.some((p) => p.country === 'UG' || p.country === 'RW')).toBe(false);
  });

  it('returns nothing for gibberish', () => {
    expect(s('zzqxw')).toEqual([]);
  });
});

describe('discovery status', () => {
  const backend = { id: 'crdb-tz', name: 'CRDB Bank', shortName: 'CRDB', kind: 'BANK' as const, country: 'TZ' as const, logoUrl: null, available: true };
  const crdb = findProvider('crdb-tz')!;
  it('maps backend knowledge to customer-facing statuses', () => {
    expect(discoveryStatus(findProvider('kcb-ke')!, undefined, false, true)).toBe('COMING_SOON');
    expect(discoveryStatus(crdb, backend, false, true)).toBe('AVAILABLE_IN_DEMO');
    expect(discoveryStatus(crdb, backend, false, false)).toBe('CONNECTION_SUPPORTED');
    expect(discoveryStatus(crdb, backend, true, true)).toBe('CONNECTED');
    expect(discoveryStatus(crdb, { ...backend, available: false }, false, true)).toBe('TEMPORARILY_UNAVAILABLE');
    expect(canConnect('COMING_SOON')).toBe(false);
  });
  it('never hides a backend provider the directory does not know', () => {
    const out = withBackendProviders(LISTED_PROVIDERS, [{ ...backend, id: 'new-ke', country: 'KE' }]);
    expect(out.find((p) => p.id === 'new-ke')?.integration).toBe('CONNECTION_SUPPORTED');
  });
});

describe('logos', () => {
  const root = path.join(__dirname, '../../../../assets/providers');
  const dirs: Record<ProviderCategory, string> = { MOBILE_MONEY: 'mobile-money', BANK: 'banks', MICROFINANCE: 'microfinance' };

  it('bundles every logo file under assets/providers/<cc>/<category>/ for a real directory entry', () => {
    let n = 0;
    for (const c of COUNTRIES)
      for (const cat of CATEGORIES) {
        const dir = path.join(root, c.toLowerCase(), dirs[cat]);
        if (!fs.existsSync(dir)) continue;
        for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.png'))) {
          const id = `${f.replace(/\.png$/, '')}-${c.toLowerCase()}`;
          expect(providerLogos[id]).toBeDefined();
          expect(findProvider(id)?.category).toBe(cat);
          n++;
        }
      }
    expect(n).toBeGreaterThanOrEqual(35);
  });
});

describe('scale', () => {
  it('searches and filters a registry of 1,000 providers quickly', () => {
    const big: DirectoryProvider[] = [];
    for (let i = 0; i < 1000; i++) {
      const country = COUNTRIES[i % COUNTRIES.length]!;
      const category = CATEGORIES[i % CATEGORIES.length]!;
      big.push({
        ...REGISTRY.KE.BANK[0]!,
        id: `synthetic-${i}-${country.toLowerCase()}`,
        displayName: `Synthetic ${category} ${i}`,
        officialName: `Synthetic ${i} Limited`,
        aliases: [`syn${i}`],
        country,
        category,
        popularRank: undefined,
      });
    }
    const list = [...LISTED_PROVIDERS, ...big];
    const t0 = Date.now();
    for (let i = 0; i < 50; i++) searchProviders(list, 'syn 42', { category: 'ALL' });
    expect(Date.now() - t0).toBeLessThan(1500);
    expect(ids(searchProviders(list, 'syn42'))).toContain('synthetic-42-ug');
    expect(searchProviders(list, '', { country: 'RW', category: 'BANK' }).length).toBe(big.filter((p) => p.country === 'RW' && p.category === 'BANK').length);
    expect(ids(searchProviders(list, 'kcb'))).toEqual(expect.arrayContaining(['kcb-ke', 'kcb-tz']));
  });
});
