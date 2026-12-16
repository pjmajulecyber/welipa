import type { DirectoryProvider } from '../../types';

/** Rwanda — mobile money. */
export const rwMobileMoney: DirectoryProvider[] = [
  {
    id: 'mtn-momo-rw',
    officialName: 'MTN Rwanda — Mobile Money (MoMo)',
    displayName: 'MTN MoMo Rwanda',
    country: 'RW',
    category: 'MOBILE_MONEY',
    providerType: 'MOBILE_MONEY_WALLET',
    website: 'https://www.mtn.co.rw',
    aliases: ['mtn', 'momo', 'mobile money'],
    availability: 'LISTED',
    verification: {
      status: 'PROVIDER_SITE_VERIFIED',
      source: 'MTN Rwanda website (MoMo *182#)',
      sourceUrl: 'https://www.mtn.co.rw/',
      verifiedOn: '2026-12-16',
    },
    currencies: ['RWF'],
    capabilities: [],
    integration: 'NONE',
    popularRank: 1,
  },
];
