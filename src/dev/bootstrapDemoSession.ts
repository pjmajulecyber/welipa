import type { ApiClient } from '@/api/client';
import { IS_MOCK } from '@/api/config';
import { secureTokenStore } from '@/api/tokenStore';

/**
 * PHASE 1 ONLY: signs in the demo customer automatically in mock mode so Home can be reviewed
 * before the onboarding and sign-in screens exist. Replaced by the real auth flow in phase 2.
 */
export async function bootstrapDemoSession(api: ApiClient): Promise<void> {
  if (!IS_MOCK) return;
  if (await secureTokenStore.getAccessToken()) {
    try {
      await api.getMe();
      return;
    } catch {
      // fall through and sign in again
    }
  }
  const ch = await api.login({ phone: '+255754123456', deviceId: 'demo-device' }).catch(() => api.register({ phone: '+255754123456', language: 'en' }));
  const res = await api.verifyPhone({ challengeId: ch.challengeId, code: '123456' });
  await secureTokenStore.setTokens(res.tokens);
}
