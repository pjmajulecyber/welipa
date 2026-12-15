import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Provider, ProviderCapabilities } from '@/api/schemas';
import { AppText, MoneyText, Skeleton } from '@/components';
import { formatRelative } from '@/lib/dates';

import { capabilityGap } from '../capabilities';
import type { BalanceState } from '../hooks';
import { providerName } from '../names';

export type BalanceView =
  | { kind: 'amount'; amount: string; currency: string; note: string; stale: boolean }
  | { kind: 'loading' }
  | { kind: 'reason'; note: string };

/**
 * A balance is an observation: always with when it was checked, or a plain reason why
 * there is none. Never a 0 or a blank.
 */
export function useBalanceView(state: BalanceState, provider?: Provider, providerCaps?: ProviderCapabilities): BalanceView {
  const { t } = useTranslation();
  const { account, balance, isLoading, isError } = state;
  const gap = capabilityGap(account, 'BALANCE_INQUIRY', providerCaps, null);
  if (gap || balance?.status === 'UNSUPPORTED') {
    return { kind: 'reason', note: t(`balance.gap.${gap ?? 'PROVIDER_UNSUPPORTED'}`, { provider: providerName(provider) }) };
  }
  if (isLoading) return { kind: 'loading' };
  if (isError || !balance) return { kind: 'reason', note: t('balance.noLastKnown') };
  if (balance.status === 'UNAVAILABLE') {
    return balance.lastKnown
      ? { kind: 'amount', amount: balance.lastKnown.available, currency: balance.currency, note: t('balance.lastKnown', { when: formatRelative(balance.lastKnown.asOf, t) }), stale: true }
      : { kind: 'reason', note: t('balance.noLastKnown') };
  }
  return { kind: 'amount', amount: balance.available, currency: balance.currency, note: t('balance.checked', { when: formatRelative(balance.asOf, t) }), stale: false };
}

export function BalanceAmount({ view }: { view: BalanceView }) {
  const { t } = useTranslation();
  if (view.kind === 'loading') {
    return (
      <View accessible accessibilityLabel={t('balance.checking')}>
        <Skeleton width={96} height={20} />
      </View>
    );
  }
  if (view.kind !== 'amount') return null;
  return <MoneyText amount={view.amount} currency={view.currency} respectHide color={view.stale ? 'muted' : 'ink'} />;
}

export function BalanceNote({ view }: { view: BalanceView }) {
  if (view.kind === 'loading') return <Skeleton width={120} height={12} />;
  return (
    <AppText variant="meta" color="muted">
      {view.note}
    </AppText>
  );
}
