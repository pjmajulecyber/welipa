/** Dev-only scenarios that change how the mock backend behaves. */
export const SCENARIOS = [
  'success',
  'insufficient_funds',
  'invalid_destination',
  'provider_unavailable',
  'timeout_then_success',
  'timeout_then_failed',
  'authorization_expired',
  'quote_expired',
  'reversal',
  'balance_unavailable',
  'offline',
  'session_expired',
  'kyc_rejected',
] as const;

export type Scenario = (typeof SCENARIOS)[number];

export const DEFAULT_SCENARIO: Scenario = 'success';
