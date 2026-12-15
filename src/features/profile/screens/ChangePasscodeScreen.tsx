import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Banner, PasscodeDots, PasscodePad, Screen } from '@/components';
import { isWeakPasscode, PASSCODE_LENGTH, savePasscode, verifyPasscode } from '@/lib/passcode';
import { useTheme } from '@/theme';

import { useSession } from '../../auth/session';

type Step = 'current' | 'new' | 'confirm';

export function ChangePasscodeScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const lock = useSession((s) => s.lock);
  const [step, setStep] = useState<Step>('current');
  const [entry, setEntry] = useState('');
  const [first, setFirst] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const complete = async (code: string) => {
    setEntry('');
    if (step === 'current') {
      setBusy(true);
      const r = await verifyPasscode(code);
      setBusy(false);
      if (r.ok) {
        setError(null);
        setStep('new');
      } else if (r.lockedUntil) {
        // Too many wrong tries: the whole app locks, same as on the unlock screen.
        lock();
      } else {
        setError(t('passcode.wrong', { count: r.remaining }));
      }
      return;
    }
    if (step === 'new') {
      if (isWeakPasscode(code)) return setError(t('passcode.weak'));
      setFirst(code);
      setError(null);
      setStep('confirm');
      return;
    }
    if (code !== first) {
      setError(t('passcode.mismatch'));
      setStep('new');
      return;
    }
    setBusy(true);
    await savePasscode(code);
    setBusy(false);
    setDone(true);
    setTimeout(() => router.back(), 1200);
  };

  const onDigit = (d: string) => {
    if (busy || done) return;
    const next = (entry + d).slice(0, PASSCODE_LENGTH);
    setEntry(next);
    if (next.length === PASSCODE_LENGTH) void complete(next);
  };

  const title = step === 'current' ? t('security.currentTitle') : step === 'new' ? t('security.newTitle') : t('passcode.confirmTitle');
  return (
    <Screen title={title} back hideOffline>
      {step !== 'current' ? <Banner tone="pending" icon="warning-outline" body={t('passcode.notPin')} /> : null}
      {done ? <Banner tone="success" body={t('security.changed')} /> : null}
      <View style={{ gap: space[2] }}>
        <PasscodeDots length={PASSCODE_LENGTH} filled={entry.length} error={!!error} />
        {error ? (
          <AppText color="danger" align="center" accessibilityLiveRegion="assertive">
            {error}
          </AppText>
        ) : null}
        <PasscodePad disabled={busy || done} onDigit={onDigit} onDelete={() => setEntry((e) => e.slice(0, -1))} />
      </View>
    </Screen>
  );
}
