import { useTranslation } from 'react-i18next';

import { EmptyState, Screen } from '@/components';

/** Temporary screen used only during phase 1 review. Removed as each phase lands. */
export function PendingPhaseScreen({ title }: { title: string }) {
  const { t } = useTranslation();
  return (
    <Screen title={title}>
      <EmptyState icon="construct-outline" title={t('common.comingNext')} />
    </Screen>
  );
}
