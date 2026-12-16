import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Destination, WelipaUser } from '@/api/schemas';
import { AppText, Banner, Button, Card, Chip, ChoiceList, EmptyState, ErrorState, ListRow, LoadingRows, Monogram, Screen, TextField, type Choice } from '@/components';
import { marketFor } from '@/config/market';
import { errorMessage } from '@/lib/errorMessage';
import { COUNTRIES, normalizePhone, type CountryCode as PhoneCountry } from '@/lib/phone';
import { noBreak } from '@/lib/text';
import { useTheme } from '@/theme';

import { corridorOpen } from '../../accounts/capabilities';
import { useProviderCapabilities } from '../../accounts/hooks';
import { accountName, providerName } from '../../accounts/names';
import { useBeneficiaries, useLookupWelipaUser } from '../../payments/hooks';
import { sourceName, useSourceLookup } from '../../payments/sources';
import { useDirectory } from '../../providers/hooks';
import { popularProviders, searchProviders } from '../../providers/search';
import type { CountryCode, DirectoryProvider } from '../../providers/types';
import { useTransferDraft } from '../draft';

type Tab = 'recipients' | 'welipa' | 'own' | 'new';
type Category = 'MOBILE_MONEY' | 'BANK';

const MARKET_BY_CURRENCY: Record<string, CountryCode> = { KES: 'KE', TZS: 'TZ', UGX: 'UG', RWF: 'RW' };

/** Validates a phone for a country we have rules for; elsewhere accepts 9–12 digits. */
function phoneFor(input: string, country: CountryCode): string | null {
  if (country in COUNTRIES) return normalizePhone(input, country as PhoneCountry);
  const digits = input.replace(/\D/g, '');
  return digits.length >= 9 && digits.length <= 12 ? `${marketFor(country).dialCode}${digits.replace(/^0/, '')}` : null;
}

export function DestinationScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const draft = useTransferDraft();
  const lookup = useSourceLookup();
  const beneficiaries = useBeneficiaries();
  const dir = useDirectory();
  const findUser = useLookupWelipaUser();

  const sourceAccount = draft.sourceKind === 'ACCOUNT' && draft.sourceAccountId ? lookup.accounts.get(draft.sourceAccountId) : undefined;
  const sourceProvider = sourceAccount ? lookup.providers.get(sourceAccount.providerId) : undefined;
  const walletBalance = draft.sourceKind === 'WALLET' ? lookup.wallet?.balances.find((b) => b.walletId === draft.sourceAccountId) : undefined;
  const currency = sourceAccount?.currency ?? walletBalance?.currency;
  const country: CountryCode = (sourceProvider?.country as CountryCode | undefined) ?? MARKET_BY_CURRENCY[currency ?? ''] ?? 'KE';
  const caps = useProviderCapabilities(sourceAccount ? [sourceAccount.providerId] : []);
  const sourceCaps = sourceAccount ? caps.get(sourceAccount.providerId) : undefined;
  // Corridors are known per account provider; for the wallet the backend checks at quote time.
  const routeOpen = (providerId: string) => (sourceAccount ? corridorOpen(sourceCaps, providerId) : true);

  const prev = draft.destination;
  const [tab, setTab] = useState<Tab>(prev?.type === 'OWN_ACCOUNT' ? 'own' : prev?.type === 'RECIPIENT' ? 'new' : prev?.type === 'WELIPA_USER' ? 'welipa' : 'recipients');
  const [beneficiaryId, setBeneficiaryId] = useState<string | null>(prev?.type === 'BENEFICIARY' ? prev.beneficiaryId : null);
  const [ownId, setOwnId] = useState<string | null>(prev?.type === 'OWN_ACCOUNT' ? prev.accountId : null);
  const [handle, setHandle] = useState(prev?.type === 'WELIPA_USER' ? prev.handle : '');
  const [user, setUser] = useState<WelipaUser | null>(null);
  const [category, setCategory] = useState<Category>('MOBILE_MONEY');
  const [query, setQuery] = useState('');
  const [recipientProvider, setRecipientProvider] = useState<string | null>(prev?.type === 'RECIPIENT' ? prev.providerId : null);
  const [identifier, setIdentifier] = useState(prev?.type === 'RECIPIENT' ? prev.identifier : '');
  const [touched, setTouched] = useState(false);

  const scope = { country, category } as const;
  const found = query.trim() ? searchProviders(dir.entries, query, scope).filter((p) => p.country === country) : popularProviders(dir.entries, country, category);
  const institutions = found.length > 0 || query.trim() ? found : searchProviders(dir.entries, '', scope);

  if (!draft.sourceAccountId || (!sourceAccount && !walletBalance)) {
    return (
      <Screen title={t('transfer.toTitle')} back>
        {lookup.isPending ? (
          <Card padded={false}>
            <LoadingRows rows={3} />
          </Card>
        ) : (
          <ErrorState onRetry={() => router.replace('/transfer')} />
        )}
      </Screen>
    );
  }

  const fromName = sourceAccount ? providerName(sourceProvider, sourceAccount.providerId) : sourceName({ sourceKind: 'WALLET', sourceAccountId: draft.sourceAccountId, sourceProviderId: '' }, lookup);

  // --- My accounts
  const own: Choice<string>[] = Array.from(lookup.accounts.values())
    .filter((a) => a.id !== draft.sourceAccountId)
    .map((a) => {
      const p = lookup.providers.get(a.providerId);
      const reason = a.currency !== currency ? t('transfer.otherCurrency', { currency: a.currency }) : !routeOpen(a.providerId) ? t('transfer.corridorClosed', { from: fromName, to: providerName(p, a.providerId) }) : undefined;
      return { value: a.id, label: accountName(a, p), description: `${providerName(p, a.providerId)} ${a.maskedIdentifier}`, disabled: !!reason, disabledReason: reason, leading: <Monogram provider={p} size={36} /> };
    });

  // --- New recipient: directory, gated by what the backend can actually pay
  const statusReason = (p: DirectoryProvider): string | undefined => {
    const backend = lookup.providers.get(p.id);
    if (!backend) return t('transfer.institutionNotYet');
    if (!backend.available) return t('connect.providerDown');
    if (!routeOpen(p.id)) return t('transfer.corridorClosed', { from: fromName, to: noBreak(p.displayName) });
    return undefined;
  };
  const institutionChoices: Choice<string>[] = institutions.map((p) => {
    const reason = statusReason(p);
    return {
      value: p.id,
      label: noBreak(p.displayName),
      disabled: !!reason,
      disabledReason: reason,
      dimWhenDisabled: false,
      leading: <Monogram provider={{ id: p.id, shortName: p.displayName, kind: p.category === 'MOBILE_MONEY' ? 'MOBILE_MONEY' : 'BANK' }} size={36} fallback="icon" />,
    };
  });
  const rp = recipientProvider ? lookup.providers.get(recipientProvider) : undefined;
  const isBank = rp?.kind === 'BANK';
  const cleaned = identifier.replace(/\s/g, '');
  const idError = !rp ? null : isBank ? (/^\d{8,16}$/.test(cleaned) ? null : t('connect.accountNumberInvalid', { min: 8, max: 16 })) : phoneFor(cleaned, country) ? null : t('connect.phoneInvalid', { provider: providerName(rp) });

  // --- Saved and recent recipients
  const recipients = [...(beneficiaries.data ?? [])].sort((a, b) => Number(b.saved) - Number(a.saved) || (b.lastUsedAt ?? '').localeCompare(a.lastUsedAt ?? ''));

  const destination: Destination | null =
    tab === 'recipients' && beneficiaryId
      ? { type: 'BENEFICIARY', beneficiaryId }
      : tab === 'own' && ownId && own.some((o) => o.value === ownId && !o.disabled)
        ? { type: 'OWN_ACCOUNT', accountId: ownId }
        : tab === 'welipa' && user
          ? { type: 'WELIPA_USER', handle: user.welipaId }
          : tab === 'new' && rp && rp.available && routeOpen(rp.id) && !idError
            ? { type: 'RECIPIENT', providerId: rp.id, identifier: isBank ? cleaned : (phoneFor(cleaned, country) ?? cleaned) }
            : null;

  const onFind = async () => {
    setUser(null);
    const h = handle.trim();
    if (!h) return;
    // A phone number is sent in international form; a Welipa ID as typed.
    const asPhone = /^[+\d\s]{9,}$/.test(h) ? phoneFor(h, country) : null;
    try {
      setUser(await findUser.mutateAsync(asPhone ?? h.toUpperCase()));
    } catch {
      // shown below
    }
  };

  const onContinue = () => {
    setTouched(true);
    if (!destination) return;
    if (JSON.stringify(destination) !== JSON.stringify(draft.destination)) draft.setDestination(destination);
    router.push('/transfer/amount');
  };

  const tabs: { key: Tab; label: string }[] = [
    { key: 'recipients', label: t('transfer.tabRecipients') },
    { key: 'welipa', label: t('transfer.tabWelipa') },
    { key: 'own', label: t('transfer.tabOwn') },
    { key: 'new', label: t('transfer.tabNew') },
  ];

  return (
    <Screen title={t('transfer.toTitle')} back footer={<Button label={t('common.continue')} disabled={!destination && !(tab === 'new' && rp)} onPress={onContinue} />}>
      <AppText variant="meta" color="muted">
        {t('transfer.step', { n: 2 })}
      </AppText>
      <AppText color="muted">
        {t('transfer.from')}: {sourceAccount ? `${accountName(sourceAccount, sourceProvider)} · ${sourceAccount.maskedIdentifier}` : fromName}
      </AppText>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
        {tabs.map((x) => (
          <Chip key={x.key} label={x.label} selected={tab === x.key} onPress={() => setTab(x.key)} />
        ))}
      </View>

      {tab === 'recipients' ? (
        beneficiaries.isPending ? (
          <Card padded={false}>
            <LoadingRows rows={3} />
          </Card>
        ) : beneficiaries.isError ? (
          <ErrorState body={t('payments.recentError')} onRetry={() => void beneficiaries.refetch()} />
        ) : recipients.length === 0 ? (
          <Card padded={false}>
            <EmptyState icon="people-outline" title={t('payments.recentTitle')} body={t('payments.recentEmpty')} />
          </Card>
        ) : (
          <ChoiceList
            label={t('transfer.tabRecipients')}
            value={beneficiaryId}
            onChange={setBeneficiaryId}
            choices={recipients.map((b) => {
              const p = lookup.providers.get(b.providerId);
              const reason = b.kind !== 'WELIPA_USER' && p && !routeOpen(p.id) ? t('transfer.corridorClosed', { from: fromName, to: providerName(p) }) : undefined;
              return {
                value: b.id,
                label: b.name ?? b.maskedIdentifier,
                description: `${b.kind === 'WELIPA_USER' ? 'Welipa' : providerName(p, b.providerId)} · ${b.maskedIdentifier}${b.saved ? ` · ${t('payments.saved')}` : ''}`,
                disabled: !!reason,
                disabledReason: reason,
                leading: <Monogram provider={b.kind === 'WELIPA_USER' ? null : p} name={b.name ?? undefined} size={36} />,
              };
            })}
          />
        )
      ) : null}

      {tab === 'welipa' ? (
        <View style={{ gap: space[3] }}>
          <AppText color="muted">{t('transfer.welipaIntro')}</AppText>
          <TextField
            label={t('transfer.welipaHandle')}
            value={handle}
            onChangeText={(v) => {
              setHandle(v);
              setUser(null);
              if (findUser.isError) findUser.reset();
            }}
            autoCapitalize="characters"
            placeholder={`WLP-XXXX-XXXX · ${COUNTRIES[(country in COUNTRIES ? country : 'KE') as PhoneCountry].example}`}
            maxLength={20}
          />
          <Button label={t('transfer.welipaFind')} variant="secondary" icon="search" loading={findUser.isPending} disabled={!handle.trim()} onPress={() => void onFind()} />
          {user ? (
            <Card padded={false}>
              <ListRow leading={<Monogram name={user.name} size={40} />} title={user.name} subtitle={`Welipa ${user.welipaId} · ${user.maskedPhone}`} trailing={<AppText variant="meta" color="success">{t('transfer.welipaFound')}</AppText>} />
            </Card>
          ) : null}
          {findUser.isError ? <Banner tone="danger" body={errorMessage(findUser.error, t)} /> : null}
        </View>
      ) : null}

      {tab === 'own' ? (
        own.length === 0 ? (
          <Card padded={false}>
            <EmptyState icon="wallet-outline" title={t('transfer.tabOwn')} body={t('transfer.noOtherAccounts')} />
          </Card>
        ) : (
          <ChoiceList label={t('transfer.tabOwn')} value={ownId} onChange={setOwnId} choices={own} />
        )
      ) : null}

      {tab === 'new' ? (
        <View style={{ gap: space[3] }}>
          <View style={{ flexDirection: 'row', gap: space[2] }}>
            <Chip label={t('directory.categoryOne.MOBILE_MONEY')} selected={category === 'MOBILE_MONEY'} onPress={() => setCategory('MOBILE_MONEY')} />
            <Chip label={t('directory.categoryOne.BANK')} selected={category === 'BANK'} onPress={() => setCategory('BANK')} />
          </View>
          <TextField label={t('transfer.institutionSearch', { country: t(`directory.country.${country}`) })} value={query} onChangeText={setQuery} maxLength={40} />
          {dir.isPending ? (
            <Card padded={false}>
              <LoadingRows rows={3} />
            </Card>
          ) : institutionChoices.length === 0 ? (
            <AppText color="muted">{t('transfer.institutionNone')}</AppText>
          ) : (
            <ChoiceList label={t('transfer.recipientProvider')} value={recipientProvider} onChange={setRecipientProvider} choices={institutionChoices} />
          )}
          {rp ? (
            <TextField
              label={isBank ? t('transfer.recipientAccount') : t('transfer.recipientNumber')}
              value={identifier}
              onChangeText={setIdentifier}
              onBlur={() => setTouched(true)}
              keyboardType={isBank ? 'number-pad' : 'phone-pad'}
              placeholder={isBank ? undefined : COUNTRIES[(country in COUNTRIES ? country : 'KE') as PhoneCountry].example}
              helper={t('transfer.recipientHint', { provider: providerName(rp) })}
              error={touched ? idError : null}
              maxLength={20}
            />
          ) : null}
          <AppText variant="meta" color="muted">
            {t('transfer.institutionHint')}
          </AppText>
        </View>
      ) : null}
    </Screen>
  );
}
