/**
 * Market configuration. Welipa's first commercial pilot is Kenya; Tanzania and other markets stay
 * configured for regional expansion. A customer's market comes from their profile (`Me.country`);
 * DEFAULT_MARKET is used before we know it (sign-up, empty states).
 */
export type MarketCode = 'KE' | 'TZ' | 'UG' | 'RW';

export type Market = {
  country: MarketCode;
  currency: string;
  timeZone: string;
  dialCode: string;
  languages: ('en' | 'sw')[];
  /** Directory id of the primary mobile money integration. */
  primaryMobileMoney: string | null;
  /** National QR framework the scanner validates against. */
  qrFramework: 'KE-QR' | 'TANQR' | null;
  /** ISO 4217 numeric code used in EMVCo QR tag 53. */
  currencyNumeric: string;
};

export const MARKETS: Record<MarketCode, Market> = {
  KE: { country: 'KE', currency: 'KES', timeZone: 'Africa/Nairobi', dialCode: '+254', languages: ['en', 'sw'], primaryMobileMoney: 'mpesa-ke', qrFramework: 'KE-QR', currencyNumeric: '404' },
  TZ: { country: 'TZ', currency: 'TZS', timeZone: 'Africa/Dar_es_Salaam', dialCode: '+255', languages: ['sw', 'en'], primaryMobileMoney: 'mpesa-tz', qrFramework: 'TANQR', currencyNumeric: '834' },
  UG: { country: 'UG', currency: 'UGX', timeZone: 'Africa/Kampala', dialCode: '+256', languages: ['en'], primaryMobileMoney: 'mtn-momo-ug', qrFramework: null, currencyNumeric: '800' },
  RW: { country: 'RW', currency: 'RWF', timeZone: 'Africa/Kigali', dialCode: '+250', languages: ['en'], primaryMobileMoney: 'mtn-momo-rw', qrFramework: null, currencyNumeric: '646' },
};

export const DEFAULT_MARKET: MarketCode = 'KE';

export function marketFor(country: string | null | undefined): Market {
  return MARKETS[(country as MarketCode) in MARKETS ? (country as MarketCode) : DEFAULT_MARKET];
}

/** ISO 4217 numeric → alpha, for the currencies Welipa markets use. */
export const CURRENCY_BY_NUMERIC: Record<string, string> = Object.fromEntries(Object.values(MARKETS).map((m) => [m.currencyNumeric, m.currency]));
