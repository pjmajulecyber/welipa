import type { ApiClient } from '@/api/client';
import { isApiError } from '@/api/errors';
import { secureTokenStore } from '@/api/tokenStore';
import { useSession } from '@/features/auth/session';
import { savePasscode } from '@/lib/passcode';

import { DEV_TOOLS_ENABLED } from './flags';

/** Tanzanian demo customer's number (kept for tests). The app asks the mock for the current market's number. */
export const DEMO_PHONE = '+255754123456';
/** Passcode set by the dev shortcut, so the demo customer can unlock after a restart. */
export const DEMO_PASSCODE = '147258';

/** Development builds in mock mode only: sign in as the seeded demo customer. */
export async function devSignInAsDemo(api: ApiClient): Promise<void> {
  if (!DEV_TOOLS_ENABLED) throw new Error('Developer tools are disabled');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { mockControl } = require('@/api/mock/control') as typeof import('@/api/mock/control');
  let ch;
  try {
    ch = await api.login({ phone: await mockControl.demoPhone(), deviceId: 'dev-device' });
  } catch (e) {
    if (!isApiError(e) || e.code !== 'NOT_FOUND') throw e;
    await mockControl.reset('seeded');
    ch = await api.login({ phone: await mockControl.demoPhone(), deviceId: 'dev-device' });
  }
  const res = await api.verifyPhone({ challengeId: ch.challengeId, code: '123456' });
  await secureTokenStore.setTokens(res.tokens);
  await savePasscode(DEMO_PASSCODE);
  useSession.setState({ status: 'unlocked', flow: null, signedOutReason: null, lockedUntil: null });
}
