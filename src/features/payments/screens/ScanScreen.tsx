import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';

import type { ResolvedQr } from '@/api/schemas';
import { AppText, Banner, Button, Card, Divider, Icon, Monogram, Screen, TextField } from '@/components';
import { marketFor } from '@/config/market';
import { demoQrCodes } from '@/dev/demoQrCodes';
import { DEV_TOOLS_ENABLED } from '@/dev/flags';
import { formatRelative } from '@/lib/dates';
import { errorMessage } from '@/lib/errorMessage';
import { formatMoney } from '@/lib/money';
import { checkQr } from '@/lib/qr';
import { useTheme } from '@/theme';

import { useMe } from '../../profile/hooks';
import { DetailRow } from '../../transfers/components/DetailRow';
import { useTransferDraft } from '../../transfers/draft';
import { useWallet } from '../../wallet/hooks';
import { useResolveQr } from '../hooks';
import { usePayDraft } from '../payDraft';

type LocalError = 'UNSUPPORTED' | 'DAMAGED' | 'CURRENCY';

/**
 * Scan & Pay. The code is checked on the phone (format, checksum, currency), then the backend
 * resolves it. Nothing is paid here: the customer sees verified details and goes on to Review.
 */
export function ScanScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { space, colors, radius } = useTheme();
  const me = useMe();
  const wallet = useWallet();
  const resolve = useResolveQr();
  const [permission, requestPermission] = useCameraPermissions();
  const [locked, setLocked] = useState(false);
  const [localError, setLocalError] = useState<LocalError | null>(null);
  const [result, setResult] = useState<ResolvedQr | null>(null);
  const [manual, setManual] = useState('');
  const [showManual, setShowManual] = useState(Platform.OS === 'web');

  const currencies = Array.from(new Set([marketFor(me.data?.country).currency, ...(wallet.data?.balances.map((b) => b.currency) ?? [])]));

  const handle = async (raw: string) => {
    if (locked) return;
    setLocked(true);
    setLocalError(null);
    setResult(null);
    resolve.reset();
    const check = checkQr(raw, currencies);
    if (!check.ok) {
      setLocalError(check.reason);
      return;
    }
    try {
      setResult(await resolve.mutateAsync(raw.trim()));
    } catch {
      // shown below
    }
  };
  const again = () => {
    setLocked(false);
    setLocalError(null);
    setResult(null);
    setManual('');
    resolve.reset();
  };

  const proceed = () => {
    if (!result) return;
    if (result.type === 'MERCHANT') {
      usePayDraft.getState().fromQr(result);
      router.push(`/pay/${result.merchant.id}`);
    } else {
      useTransferDraft.getState().presetDestination({ type: 'WELIPA_USER', handle: result.person.welipaId }, result.amount ?? '', result.note ?? '');
      router.push('/transfer');
    }
  };

  const canUseCamera = Platform.OS !== 'web';
  const busy = resolve.isPending;

  return (
    <Screen
      title={t('scan.title')}
      back
      footer={
        result ? (
          <View style={{ gap: space[2] }}>
            <Button label={t('common.continue')} onPress={proceed} />
            <Button label={t('scan.again')} variant="ghost" onPress={again} />
          </View>
        ) : locked && !busy ? (
          <Button label={t('scan.again')} variant="secondary" onPress={again} />
        ) : undefined
      }>
      {!result ? (
        canUseCamera && permission?.granted && !locked ? (
          <View style={{ height: 300, borderRadius: radius.surface, overflow: 'hidden', backgroundColor: colors.qrInk }}>
            <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={({ data }) => void handle(data)} />
          </View>
        ) : canUseCamera && permission && !permission.granted && !locked ? (
          <Card style={{ gap: space[3], alignItems: 'flex-start' }}>
            <Icon name="camera-outline" size={28} color="muted" />
            <AppText>{t('scan.cameraWhy')}</AppText>
            {permission.canAskAgain ? (
              <Button label={t('scan.allowCamera')} block={false} onPress={() => void requestPermission()} />
            ) : (
              <AppText color="muted">{t('scan.cameraBlocked')}</AppText>
            )}
          </Card>
        ) : null
      ) : null}

      {!result && !locked ? <AppText color="muted">{canUseCamera ? t('scan.hint') : t('scan.webHint')}</AppText> : null}
      {busy ? <Banner tone="checking" icon="shield-checkmark-outline" body={t('scan.verifying')} /> : null}
      {localError ? <Banner tone="danger" title={t('scan.notPaid')} body={t(`scan.error.${localError}`)} /> : null}
      {resolve.isError ? <Banner tone="danger" title={t('scan.notPaid')} body={errorMessage(resolve.error, t)} /> : null}

      {result?.type === 'MERCHANT' ? (
        <Card padded={false}>
          <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'center', padding: space[4] }}>
            <Monogram name={result.merchant.name} size={44} />
            <View style={{ flex: 1, gap: 2 }}>
              <AppText variant="subheading">{result.merchant.name}</AppText>
              <AppText variant="meta" color={result.merchant.verified ? 'success' : 'pending'}>
                {result.merchant.verified ? t('scan.verified') : t('scan.unverified')}
              </AppText>
            </View>
          </View>
          <Divider inset={space[4]} />
          {result.merchant.tillNumber ? <DetailRow label={t('pay.till')} value={result.merchant.tillNumber} /> : null}
          {result.merchant.city ? <DetailRow label={t('pay.location')} value={[result.merchant.city, t(`directory.country.${result.merchant.country}`, { defaultValue: result.merchant.country })].join(', ')} /> : null}
          {result.merchant.category ? <DetailRow label={t('pay.category')} value={result.merchant.category} /> : null}
          <DetailRow label={t('scan.amount')} value={result.amount ? formatMoney(result.amount, result.currency) : t('scan.youEnter')} strong={!!result.amount} />
          {result.reference ? <DetailRow label={t('scan.reference')} value={result.reference} /> : null}
          <DetailRow label={t('scan.codeType')} value={t(`scan.format.${result.format}`)} sub={result.dynamic ? t('scan.dynamic') : t('scan.static')} />
          {result.expiresAt ? <DetailRow label={t('scan.validUntil')} value={formatRelative(result.expiresAt, t)} /> : null}
        </Card>
      ) : null}

      {result?.type === 'PERSON' ? (
        <Card padded={false}>
          <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'center', padding: space[4] }}>
            <Monogram name={result.person.name} size={44} />
            <View style={{ flex: 1, gap: 2 }}>
              <AppText variant="subheading">{result.person.name}</AppText>
              <AppText variant="meta" color="success">
                {t('scan.verifiedPerson')}
              </AppText>
            </View>
          </View>
          <Divider inset={space[4]} />
          <DetailRow label={t('receive.welipaId')} value={result.person.welipaId} />
          <DetailRow label={t('scan.phone')} value={result.person.maskedPhone} />
          <DetailRow label={t('scan.amount')} value={result.amount ? formatMoney(result.amount, result.currency) : t('scan.youEnter')} strong={!!result.amount} />
        </Card>
      ) : null}

      {!result && !locked ? (
        showManual ? (
          <View style={{ gap: space[2] }}>
            <TextField label={t('scan.pasteLabel')} value={manual} onChangeText={setManual} autoCapitalize="none" autoCorrect={false} multiline maxLength={512} />
            <Button label={t('scan.check')} variant="secondary" disabled={!manual.trim()} onPress={() => void handle(manual)} />
          </View>
        ) : (
          <Button label={t('scan.pasteInstead')} variant="ghost" onPress={() => setShowManual(true)} />
        )
      ) : null}

      {!result && !locked ? <Button label={t('scan.useTill')} variant="ghost" icon="keypad-outline" onPress={() => router.push('/pay')} /> : null}

      {DEV_TOOLS_ENABLED && !result && !locked ? (
        <Card style={{ gap: space[2] }}>
          <AppText variant="meta" weight="semibold">
            {t('scan.demoTitle')}
          </AppText>
          {demoQrCodes().map((c) => (
            <Button key={c.key} label={c.label} variant="secondary" compact onPress={() => void handle(c.payload)} />
          ))}
        </Card>
      ) : null}
      <Banner tone="neutral" icon="lock-closed-outline" body={t('scan.safety')} />
    </Screen>
  );
}
