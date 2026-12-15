import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Account, Capability, Provider, ProviderCapabilities } from '@/api/schemas';
import { AppText, Divider, Icon } from '@/components';
import { useTheme } from '@/theme';

import { capabilityGap } from '../capabilities';
import { providerName } from '../names';

/** Capabilities shown to the customer for an account, in the order they matter. */
export function displayCapabilities(provider?: Provider | null): Capability[] {
  const send: Capability[] = provider?.kind === 'BANK' ? ['BANK_TO_WALLET', 'BANK_TO_BANK'] : ['WALLET_TO_WALLET', 'WALLET_TO_BANK'];
  return ['BALANCE_INQUIRY', 'TRANSACTION_HISTORY', ...send];
}

/**
 * "What this account can do": each capability with a plain yes, or the one-line reason it's
 * missing. Never colour alone: every row has an icon shape and text.
 */
export function CapabilityList({ account, provider, providerCaps }: { account: Account; provider?: Provider | null; providerCaps?: ProviderCapabilities | null }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const caps = displayCapabilities(provider);
  return (
    <View>
      {caps.map((cap, i) => {
        const gap = capabilityGap(account, cap, providerCaps, provider);
        const label = t(`accounts.cap.${cap}`);
        const note = gap ? t(`accounts.gap.${gap}`, { provider: providerName(provider) }) : t('accounts.available');
        return (
          <View key={cap}>
            {i > 0 ? <Divider inset={space[4]} /> : null}
            <View accessible accessibilityLabel={`${label}. ${note}`} style={{ flexDirection: 'row', gap: space[3], paddingHorizontal: space[4], paddingVertical: space[3], alignItems: 'flex-start' }}>
              <Icon name={gap ? 'remove-circle-outline' : 'checkmark-circle'} color={gap ? 'muted' : 'success'} />
              <View style={{ flex: 1, gap: 2 }}>
                <AppText weight="semibold">{label}</AppText>
                <AppText variant="meta" color="muted">
                  {note}
                </AppText>
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}
