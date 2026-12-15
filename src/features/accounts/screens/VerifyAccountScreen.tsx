import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { IS_MOCK } from '@/api/config';
import { AppText, Banner, Button, ErrorState, LoadingRows, OtpInput, Screen } from '@/components';
import { errorMessage } from '@/lib/errorMessage';

import { useVerifications } from '../connectDraft';
import { useAccount, useProviders, useStartVerification, useVerifyAccount } from '../hooks';
import { providerName } from '../names';

/**
 * Ownership check with a one-time code from the provider. Never a PIN: the copy says so.
 * Used right after connecting (from=connect) and from the account screen.
 */
export function VerifyAccountScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const account = useAccount(id);
  const providers = useProviders();
  const provider = account.data ? providers.byId.get(account.data.providerId) : undefined;
  const name = providerName(provider, account.data?.providerId ?? '');
  const verification = useVerifications((s) => s.byAccount[id]);
  const put = useVerifications((s) => s.put);
  const clear = useVerifications((s) => s.clear);
  const start = useStartVerification();
  const verify = useVerifyAccount();
  const [code, setCode] = useState('');
  const [resent, setResent] = useState(false);
  const requested = useRef(false);

  const requestCode = async (isResend: boolean) => {
    try {
      const v = await start.mutateAsync(id);
      put(id, v);
      setCode('');
      setResent(isResend);
    } catch {
      // shown from start.error
    }
  };

  const needsCode = !verification && account.data?.accessLevel === 'CONNECTED';
  useEffect(() => {
    if (needsCode && !requested.current) {
      requested.current = true;
      void requestCode(false);
    }
    // requestCode is stable enough for a one-shot request on arrival
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsCode]);

  const finish = () => {
    if (from === 'connect') router.replace({ pathname: '/accounts/connect/done', params: { id } });
    else router.back();
  };

  const onVerify = async (value = code) => {
    if (!verification || verify.isPending) return;
    const length = verification.codeLength ?? 6;
    if (value.length !== length) return;
    try {
      await verify.mutateAsync({ accountId: id, verificationId: verification.verificationId, code: value });
      clear(id);
      finish();
    } catch {
      setCode('');
    }
  };

  const later = () => {
    clear(id);
    if (from === 'connect') router.replace({ pathname: '/accounts/connect/done', params: { id } });
    else router.back();
  };

  if (account.isError) {
    return (
      <Screen title={t('connect.verifyTitle')} back>
        <ErrorState body={t('accounts.notFound')} onRetry={() => void account.refetch()} />
      </Screen>
    );
  }

  const length = verification?.codeLength ?? 6;
  return (
    <Screen
      title={t('connect.verifyTitle')}
      back
      footer={
        <>
          <Button label={t('connect.verifyButton')} loading={verify.isPending} disabled={!verification || code.length !== length || verify.isPending} onPress={() => void onVerify()} />
          <Button variant="ghost" label={t('connect.later')} onPress={later} />
        </>
      }>
      {from === 'connect' ? (
        <AppText variant="meta" color="muted">
          {t('connect.step', { n: 4 })}
        </AppText>
      ) : null}
      {!verification && account.data && account.data.accessLevel !== 'CONNECTED' ? (
        <Banner tone="success" title={t('accounts.accessSteps.VERIFIED')} body={t('accounts.accessStepHint.VERIFIED')} />
      ) : !verification ? (
        start.isError ? (
          <Banner
            tone="danger"
            title={t('connect.sendFailed', { provider: name })}
            body={errorMessage(start.error, t)}
            action={<Button variant="secondary" compact block={false} label={t('common.retry')} onPress={() => void requestCode(false)} />}
          />
        ) : (
          <>
            <AppText color="muted">{t('connect.sending', { provider: name })}</AppText>
            <LoadingRows rows={1} />
          </>
        )
      ) : (
        <>
          <AppText>{t('connect.verifyBody', { provider: name, length })}</AppText>
          <OtpInput
            label={t('otp.label')}
            length={length}
            value={code}
            error={verify.isError}
            onChange={(v) => {
              setCode(v);
              if (v.length === length) void onVerify(v);
            }}
          />
          {verify.isError ? <Banner tone="danger" body={errorMessage(verify.error, t)} /> : null}
          {resent ? <Banner tone="success" body={t('connect.resent')} /> : null}
          {IS_MOCK ? (
            <AppText variant="meta" color="muted">
              {t('otp.demoHint')}
            </AppText>
          ) : null}
          <Button variant="ghost" block={false} label={t('connect.resend')} loading={start.isPending} onPress={() => void requestCode(true)} />
        </>
      )}
    </Screen>
  );
}
