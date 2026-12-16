import type { DirectoryProvider } from '../../types';

/** Tanzania — microfinance banks. */
export const tzMicrofinance: DirectoryProvider[] = [
  {
    id: 'selcom-tz',
    officialName: 'Selcom Microfinance Bank Tanzania Limited',
    displayName: 'Selcom Microfinance Bank',
    country: 'TZ',
    category: 'MICROFINANCE',
    providerType: 'MICROFINANCE_BANK',
    website: 'https://selcom.bank',
    aliases: ['selcom', 'smfb', 'microfinance', 'mfb'],
    availability: 'LISTED',
    verification: {
      status: 'PROVIDER_SITE_VERIFIED',
      source: 'Selcom Microfinance Bank website (smfb.co.tz redirects here)',
      sourceUrl: 'https://selcom.bank/',
      verifiedOn: '2026-12-16',
    },
    currencies: ['TZS'],
    capabilities: [],
    integration: 'NONE',
  },
];
