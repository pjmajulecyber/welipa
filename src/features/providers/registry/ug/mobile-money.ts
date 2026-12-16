import type { DirectoryProvider } from '../../types';

/** Uganda — mobile money. */
export const ugMobileMoney: DirectoryProvider[] = [
  {
    id: 'airtel-ug',
    officialName: 'Airtel Uganda — Airtel Money',
    displayName: 'Airtel Money Uganda',
    country: 'UG',
    category: 'MOBILE_MONEY',
    providerType: 'MOBILE_MONEY_WALLET',
    website: 'https://www.airtel.co.ug',
    aliases: ['airtel', 'airtel money'],
    availability: 'LISTED',
    verification: {
      status: 'PROVIDER_SITE_VERIFIED',
      source: 'Airtel Uganda website (Airtel Money notices)',
      sourceUrl: 'https://www.airtel.co.ug/',
      verifiedOn: '2026-12-16',
    },
    currencies: ['UGX'],
    capabilities: [],
    integration: 'NONE',
    popularRank: 2,
  },
  {
    id: 'mtn-momo-ug',
    officialName: 'MTN Uganda — Mobile Money (MoMo)',
    displayName: 'MTN MoMo Uganda',
    country: 'UG',
    category: 'MOBILE_MONEY',
    providerType: 'MOBILE_MONEY_WALLET',
    website: 'https://www.mtn.co.ug',
    aliases: ['mtn', 'momo', 'mobile money'],
    availability: 'LISTED',
    verification: {
      status: 'PROVIDER_SITE_VERIFIED',
      source: 'MTN Uganda website (MoMo send/receive)',
      sourceUrl: 'https://www.mtn.co.ug/',
      verifiedOn: '2026-12-16',
    },
    currencies: ['UGX'],
    capabilities: [],
    integration: 'NONE',
    popularRank: 1,
  },
];
