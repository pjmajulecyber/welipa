import type { CountryCode, DirectoryProvider, ProviderCategory } from '../types';
import { keBanks } from './ke/banks';
import { keMicrofinance } from './ke/microfinance';
import { keMobileMoney } from './ke/mobile-money';
import { rwBanks } from './rw/banks';
import { rwMicrofinance } from './rw/microfinance';
import { rwMobileMoney } from './rw/mobile-money';
import { tzBanks } from './tz/banks';
import { tzMicrofinance } from './tz/microfinance';
import { tzMobileMoney } from './tz/mobile-money';
import { ugBanks } from './ug/banks';
import { ugMicrofinance } from './ug/microfinance';
import { ugMobileMoney } from './ug/mobile-money';

/**
 * The single provider directory. To add an institution, add a record to the file for its country and
 * category (registry/<country>/<category>.ts); to add a country, add its three files here and its code
 * to COUNTRIES. Screens never list providers themselves.
 */
export const REGISTRY: Record<CountryCode, Record<ProviderCategory, DirectoryProvider[]>> = {
  TZ: { MOBILE_MONEY: tzMobileMoney, BANK: tzBanks, MICROFINANCE: tzMicrofinance },
  KE: { MOBILE_MONEY: keMobileMoney, BANK: keBanks, MICROFINANCE: keMicrofinance },
  UG: { MOBILE_MONEY: ugMobileMoney, BANK: ugBanks, MICROFINANCE: ugMicrofinance },
  RW: { MOBILE_MONEY: rwMobileMoney, BANK: rwBanks, MICROFINANCE: rwMicrofinance },
};

/** Every record in the directory, including any awaiting confirmation. */
export const ALL_PROVIDERS: DirectoryProvider[] = Object.values(REGISTRY).flatMap((byCategory) => Object.values(byCategory).flat());

/** What customers can discover. Records awaiting confirmation are never shown. */
export const LISTED_PROVIDERS: DirectoryProvider[] = ALL_PROVIDERS.filter((p) => p.availability === 'LISTED');

export function findProvider(id: string): DirectoryProvider | undefined {
  return ALL_PROVIDERS.find((p) => p.id === id);
}
