import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';

import type { WalletStatement } from '@/api/schemas';
import { AppText, Banner, Button, Card, ChoiceList, Divider, Screen } from '@/components';
import { logger } from '@/lib/logger';
import { formatMoney } from '@/lib/money';
import { sharePdf } from '@/lib/pdf';
import { useTheme } from '@/theme';

import { DetailRow } from '../../transfers/components/DetailRow';
import { useWallet, useWalletStatement } from '../hooks';
import { statementHtml } from '../statement';

type Period = 'thisMonth' | 'lastMonth' | 'last3';

/** [from, to) for a period, in local time. */
export function periodRange(p: Period, now: Date): { from: Date; to: Date } {
  const y = now.getFullYear();
  const m = now.getMonth();
  if (p === 'thisMonth') return { from: new Date(y, m, 1), to: now };
  if (p === 'lastMonth') return { from: new Date(y, m - 1, 1), to: new Date(y, m, 1) };
  return { from: new Date(y, m - 2, 1), to: now };
}

export function WalletStatementScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const params = useLocalSearchParams<{ currency?: string }>();
  const wallet = useWallet();
  const currency = params.currency ?? wallet.data?.balances[0]?.currency;
  const create = useWalletStatement();
  const [period, setPeriod] = useState<Period>('thisMonth');
  const [statement, setStatement] = useState<WalletStatement | null>(null);
  const [shareError, setShareError] = useState(false);
  const [sharing, setSharing] = useState(false);

  const onCreate = async () => {
    if (!currency) return;
    setStatement(null);
    const { from, to } = periodRange(period, new Date());
    try {
      setStatement(await create.mutateAsync({ currency, from: from.toISOString(), to: to.toISOString() }));
    } catch {
      // shown below
    }
  };
  const onShare = async () => {
    if (!statement) return;
    setShareError(false);
    setSharing(true);
    try {
      await sharePdf(statementHtml(statement, t), t('wallet.pdfTitle'));
    } catch (e) {
      logger.warn('statement pdf failed', { reason: e instanceof Error ? e.message : 'unknown' });
      setShareError(true);
    } finally {
      setSharing(false);
    }
  };

  return (
    <Screen
      title={t('wallet.statementTitle')}
      back
      footer={
        statement ? (
          <Button label={t('wallet.statementShare')} icon="download-outline" loading={sharing} onPress={() => void onShare()} />
        ) : (
          <Button label={t('wallet.statementCreate')} loading={create.isPending} disabled={!currency} onPress={() => void onCreate()} />
        )
      }>
      <AppText color="muted">{t('wallet.statementIntro')}</AppText>
      <View style={{ gap: space[2] }}>
        <AppText variant="subheading" accessibilityRole="header">
          {t('wallet.periodLabel')}
        </AppText>
        <ChoiceList
          label={t('wallet.periodLabel')}
          value={period}
          onChange={(p) => {
            setPeriod(p);
            setStatement(null);
          }}
          choices={(['thisMonth', 'lastMonth', 'last3'] as const).map((p) => ({ value: p, label: t(`wallet.period.${p}`) }))}
        />
      </View>
      {statement ? (
        <Card padded={false}>
          <DetailRow label={t('wallet.opening')} value={formatMoney(statement.opening, statement.currency)} />
          <Divider inset={space[4]} />
          <DetailRow label={t('wallet.closing')} value={formatMoney(statement.closing, statement.currency)} strong />
          <Divider inset={space[4]} />
          <DetailRow label={t('wallet.history')} value={t('wallet.statementReady', { count: statement.entries.length })} />
        </Card>
      ) : null}
      {statement && Platform.OS === 'web' ? <AppText variant="meta" color="muted">{t('receipt.webHint')}</AppText> : null}
      {create.isError ? <Banner tone="danger" body={t('wallet.statementError')} /> : null}
      {shareError ? <Banner tone="danger" body={t('receipt.error')} /> : null}
    </Screen>
  );
}
