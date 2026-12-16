import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share, View } from 'react-native';

import { AppText, Banner, Button, Card, ErrorState, IconButton, QrCode, Screen, Skeleton } from '@/components';
import { logger } from '@/lib/logger';
import { useTheme } from '@/theme';

import { useReceiveDetails } from '../hooks';

/** Personal receive details: Welipa ID and a static QR. The QR carries no phone number. */
export function ReceiveScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { space } = useTheme();
  const details = useReceiveDetails();
  const d = details.data;
  const [copied, setCopied] = useState(false);

  const share = async () => {
    if (!d) return;
    try {
      await Share.share({ message: t('receive.shareMessage', { name: d.name ?? '', id: d.welipaId }) });
    } catch (e) {
      logger.warn('share failed', { reason: e instanceof Error ? e.message : 'unknown' });
    }
  };

  return (
    <Screen
      title={t('receive.title')}
      back
      onRefresh={() => void details.refetch()}
      footer={d ? <Button label={t('receive.requestAmount')} icon="cash-outline" onPress={() => router.push('/receive/request')} /> : undefined}>
      {details.isPending ? (
        <View style={{ gap: space[3], alignItems: 'center' }}>
          <Skeleton width={220} height={220} />
          <Skeleton width={180} />
        </View>
      ) : details.isError || !d ? (
        <ErrorState body={t('receive.loadError')} onRetry={() => void details.refetch()} />
      ) : (
        <>
          <AppText color="muted">{t('receive.intro')}</AppText>
          <Card style={{ alignItems: 'center', gap: space[3] }}>
            {d.name ? (
              <AppText variant="heading" align="center">
                {d.name}
              </AppText>
            ) : null}
            <QrCode payload={d.qrPayload} accessibilityLabel={t('receive.qrA11y', { id: d.welipaId })} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
              <View style={{ alignItems: 'center' }}>
                <AppText variant="meta" color="muted">
                  {t('receive.welipaId')}
                </AppText>
                <AppText weight="bold" tabular selectable>
                  {d.welipaId}
                </AppText>
              </View>
              <IconButton
                icon={copied ? 'checkmark' : 'copy-outline'}
                label={t('receive.copyId')}
                onPress={() => void Clipboard.setStringAsync(d.welipaId).then(() => setCopied(true))}
              />
            </View>
            {copied ? (
              <AppText variant="meta" color="success" accessibilityLiveRegion="polite">
                {t('common.copied')}
              </AppText>
            ) : null}
            <AppText variant="meta" color="muted">
              {t('receive.phone', { phone: d.maskedPhone })}
            </AppText>
          </Card>
          <Button label={t('receive.share')} icon="share-outline" variant="secondary" onPress={() => void share()} />
          <Banner tone="neutral" icon="information-circle-outline" body={t('receive.where')} />
        </>
      )}
    </Screen>
  );
}
