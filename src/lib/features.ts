import { IS_MOCK } from '@/api/config';

/**
 * Welipa does not hold customer money. A Welipa wallet is a future, licensed feature, so the
 * wallet card and "Add Money" exist only to show the design in demo (mock) mode, and even
 * there they only explain that the wallet isn't available. Off in http mode.
 */
export const FEATURE_WALLET = IS_MOCK;
