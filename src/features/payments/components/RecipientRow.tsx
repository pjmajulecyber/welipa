import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import type { Beneficiary, Provider } from '@/api/schemas';
import { AppText, ListRow, Monogram } from '@/components';

import { providerName } from '../../accounts/names';

/** A saved or recent recipient. Identifiers arrive masked from the backend and stay that way. */
export function RecipientRow({ b, provider, onPress, trailing }: { b: Beneficiary; provider?: Provider; onPress?: () => void; trailing?: ReactNode }) {
  const { t } = useTranslation();
  const via = b.kind === 'WELIPA_USER' ? 'Welipa' : providerName(provider, b.providerId);
  const name = b.name ?? b.maskedIdentifier;
  return (
    <ListRow
      leading={<Monogram provider={b.kind === 'WELIPA_USER' ? null : provider} name={name} size={40} />}
      title={name}
      subtitle={`${via} · ${b.maskedIdentifier}`}
      trailing={
        b.saved ? (
          <AppText variant="meta" color="muted">
            {t('payments.saved')}
          </AppText>
        ) : (
          trailing
        )
      }
      onPress={onPress}
      chevron={!!onPress}
      accessibilityLabel={onPress ? t('payments.sendTo', { name }) : undefined}
    />
  );
}
