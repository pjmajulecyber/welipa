import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button, EmptyState, Screen } from '@/components';
import { DEV_TOOLS_ENABLED } from '@/dev/flags';

export default function ProfileTab() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Screen title={t('tabs.profile')}>
      <EmptyState icon="construct-outline" title={t('common.comingNext')} />
      {DEV_TOOLS_ENABLED ? <Button variant="secondary" icon="construct-outline" label={t('dev.title')} onPress={() => router.push('/dev')} /> : null}
    </Screen>
  );
}
