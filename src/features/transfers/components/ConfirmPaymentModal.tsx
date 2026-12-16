import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Button, PasscodeDots, PasscodePad } from '@/components';
import { authenticateBiometric, biometricsAvailable } from '@/lib/biometrics';
import { PASSCODE_LENGTH, verifyPasscode } from '@/lib/passcode';
import { usePrefs } from '@/state/prefs';
import { useTheme } from '@/theme';

import { useSession } from '../../auth/session';

/**
 * Confirms a Welipa Wallet payment with the customer's Welipa passcode (checked on the device only)
 * or biometrics. This is the app passcode, never a mobile money PIN, and it is never sent or stored.
 */
export function ConfirmPaymentModal({ visible, summary, onConfirmed, onCancel }: { visible: boolean; summary: string; onConfirmed: () => void; onCancel: () => void }) {
  const { t } = useTranslation();
  const { colors, space } = useTheme();
  const lock = useSession((s) => s.lock);
  const bioEnabled = usePrefs((s) => s.biometricsEnabled);
  const [entry, setEntry] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [bio, setBio] = useState(false);

  useEffect(() => {
    if (!visible) return;
    let live = true;
    void (async () => {
      const ok = bioEnabled && (await biometricsAvailable());
      if (!live) return;
      setBio(ok);
      if (ok && (await authenticateBiometric(t('transfer.confirmPrompt'), t('common.cancel')))) onConfirmed();
    })();
    return () => {
      live = false;
    };
    // Runs when the sheet opens. The parent mounts it only while open, so state starts fresh each time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const complete = async (code: string) => {
    setBusy(true);
    const r = await verifyPasscode(code);
    setBusy(false);
    setEntry('');
    if (r.ok) {
      setError(null);
      onConfirmed();
    } else if (r.lockedUntil) {
      onCancel();
      lock();
    } else setError(t('passcode.wrong', { count: r.remaining }));
  };

  const onDigit = (d: string) => {
    if (busy) return;
    const next = (entry + d).slice(0, PASSCODE_LENGTH);
    setEntry(next);
    if (next.length === PASSCODE_LENGTH) void complete(next);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCancel}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, padding: space[4], gap: space[4], justifyContent: 'space-between' }}>
        <View style={{ gap: space[2] }}>
          <AppText variant="title" accessibilityRole="header">
            {t('transfer.confirmTitle')}
          </AppText>
          <AppText>{summary}</AppText>
          <AppText color="muted">{t('transfer.confirmBody')}</AppText>
        </View>
        <View style={{ gap: space[3] }}>
          <PasscodeDots length={PASSCODE_LENGTH} filled={entry.length} error={!!error} />
          {error ? (
            <AppText color="danger" align="center" accessibilityLiveRegion="assertive">
              {error}
            </AppText>
          ) : null}
          <PasscodePad
            disabled={busy}
            onDigit={onDigit}
            onDelete={() => setEntry((e) => e.slice(0, -1))}
            extra={
              bio
                ? {
                    icon: 'finger-print',
                    label: t('transfer.confirmBiometric'),
                    onPress: () => void authenticateBiometric(t('transfer.confirmPrompt'), t('common.cancel')).then((ok) => ok && onConfirmed()),
                  }
                : undefined
            }
          />
          <Button label={t('common.cancel')} variant="ghost" onPress={onCancel} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}
