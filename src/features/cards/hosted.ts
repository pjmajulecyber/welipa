import { router } from 'expo-router';
import * as Linking from 'expo-linking';

import { DEV_TOOLS_ENABLED } from '@/dev/flags';

/** Scheme the demo backend uses for its stand-in processor page. Never produced by a real backend. */
const DEMO_SCHEME = 'welipa-demo-processor://enroll/';

/**
 * Opens the card processor's hosted card form. The card number and CVV are typed there, on the
 * processor's page, never into a Welipa field. In demo builds the stand-in page is a dev screen.
 */
export async function openHostedCardPage(url: string): Promise<void> {
  if (url.startsWith(DEMO_SCHEME)) {
    if (!DEV_TOOLS_ENABLED) throw new Error('demo processor unavailable');
    router.push({ pathname: '/dev-processor', params: { id: url.slice(DEMO_SCHEME.length) } });
    return;
  }
  if (!/^https:\/\//.test(url)) throw new Error('refusing non-https card page');
  await Linking.openURL(url);
}
