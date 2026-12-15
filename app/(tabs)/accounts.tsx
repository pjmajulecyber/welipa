import { useTranslation } from 'react-i18next';

import { PendingPhaseScreen } from '@/features/PendingPhaseScreen';

export default function Screen() {
  const { t } = useTranslation();
  return <PendingPhaseScreen title={t('tabs.accounts')} />;
}
