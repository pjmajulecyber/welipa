/**
 * Welipa itself never holds customer money. The Welipa Wallet is e-money held by a licensed
 * issuer (shown as "Held by {issuer}"), and its balances, limits and status come only from the
 * backend. The app shows the wallet only when the backend returns one for this customer, so this
 * flag is a kill switch: set EXPO_PUBLIC_WALLET=off to hide every wallet entry point.
 */
export const FEATURE_WALLET = process.env.EXPO_PUBLIC_WALLET !== 'off';
