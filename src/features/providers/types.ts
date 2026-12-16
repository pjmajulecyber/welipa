import type { Capability } from '@/api/schemas';

/**
 * The provider directory: every financial institution a customer can find in Welipa.
 *
 * Discovery is separate from connectivity. A directory entry says the institution exists and was
 * verified; whether it can be connected comes from the backend (`listProviders`) and capability
 * checks, never from this file. Nothing here makes a provider transaction-enabled.
 */
export const COUNTRIES = ['TZ', 'KE', 'UG', 'RW'] as const;
export type CountryCode = (typeof COUNTRIES)[number];

export const CATEGORIES = ['MOBILE_MONEY', 'BANK', 'MICROFINANCE'] as const;
export type ProviderCategory = (typeof CATEGORIES)[number];

export type ProviderType =
  | 'MOBILE_MONEY_WALLET'
  | 'PAYMENT_SERVICE_PROVIDER_WALLET'
  | 'COMMERCIAL_BANK'
  | 'MORTGAGE_FINANCE_INSTITUTION'
  | 'MICROFINANCE_BANK';

/** Whether the institution is shown to customers in discovery. */
export type DirectoryAvailability = 'LISTED' | 'AWAITING_CONFIRMATION';

export type VerificationStatus =
  /** Found in the regulator's current licensed directory. */
  | 'REGULATOR_VERIFIED'
  /** Service confirmed on the provider's own website; regulator listing not confirmed. */
  | 'PROVIDER_SITE_VERIFIED'
  /** Not confirmed; kept out of discovery. */
  | 'AWAITING_CONFIRMATION';

/**
 * How far Welipa's own integration goes. `NONE` for every institution unless the backend offers it.
 * `DEMO` = connectable in the mock backend only. Never set `TRANSACTION_ENABLED` from the directory.
 */
export type IntegrationStatus = 'NONE' | 'DEMO' | 'CONNECTION_SUPPORTED' | 'TRANSACTION_ENABLED';

export type DirectoryProvider = {
  /** Country-specific, collision-free: `<brand>-<country>`, e.g. `kcb-ke`, `kcb-tz`. Matches the backend id when connectable. */
  id: string;
  officialName: string;
  displayName: string;
  country: CountryCode;
  category: ProviderCategory;
  providerType: ProviderType;
  website: string | null;
  /** Common brand names and abbreviations customers may type. */
  aliases: string[];
  availability: DirectoryAvailability;
  verification: { status: VerificationStatus; source: string; sourceUrl: string | null; verifiedOn: string };
  currencies: string[];
  /** Capabilities Welipa has confirmed for this provider. Empty unless an integration exists; live capabilities come from the backend. */
  capabilities: Capability[];
  integration: IntegrationStatus;
  /** Lower = more popular in its country. Omitted = not in the popular list. */
  popularRank?: number;
  /** Anything the team must know (e.g. pending licence check). Not shown to customers. */
  note?: string;
};
