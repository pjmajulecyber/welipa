import { useTranslation } from 'react-i18next';

import { EmptyState, Screen } from '@/components';
import { DevTools } from '@/dev/DevTools';

export default function ProfileTab() {
  const { t } = useTranslation();
  return (
    <Screen title={t('tabs.profile')}>
      <EmptyState icon="construct-outline" title={t('common.comingNext')} />
      <DevTools />
    </Screen>
  );
}
