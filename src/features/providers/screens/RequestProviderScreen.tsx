import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ProviderRequestInputSchema } from '@/api/schemas';
import { AppText, Banner, Button, Chip, EmptyState, Screen, TextField } from '@/components';
import { useMe } from '@/features/profile/hooks';
import { useTheme } from '@/theme';

import { useRequestProvider } from '../hooks';
import { CATEGORIES, COUNTRIES, type CountryCode, type ProviderCategory } from '../types';

const isCountry = (v: unknown): v is CountryCode => typeof v === 'string' && (COUNTRIES as readonly string[]).includes(v);
const isCategory = (v: unknown): v is ProviderCategory => typeof v === 'string' && (CATEGORIES as readonly string[]).includes(v);

/**
 * Asks Welipa to consider adding a provider. It only records a request: it never connects anything,
 * and the confirmation says so.
 */
export function RequestProviderScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ name?: string; country?: string; category?: string }>();
  const me = useMe();
  const mutation = useRequestProvider();

  const [name, setName] = useState(typeof params.name === 'string' ? params.name : '');
  const [country, setCountry] = useState<CountryCode>(isCountry(params.country) ? params.country : (me.data?.country ?? 'KE'));
  const [category, setCategory] = useState<ProviderCategory | null>(isCategory(params.category) ? params.category : null);
  const [touched, setTouched] = useState(false);

  const parsed = ProviderRequestInputSchema.safeParse({ name, country, category });
  const nameError = touched && !ProviderRequestInputSchema.shape.name.safeParse(name).success ? t('directory.request.nameInvalid') : null;

  if (mutation.isSuccess) {
    return (
      <Screen title={t('directory.request.title')} back>
        <EmptyState
          icon="checkmark-circle-outline"
          title={t('directory.request.doneTitle')}
          body={t('directory.request.doneBody', { name: mutation.data.name, country: t(`directory.country.${mutation.data.country}`) })}
          action={{ label: t('directory.request.done'), onPress: () => router.back() }}
        />
      </Screen>
    );
  }

  return (
    <Screen
      title={t('directory.request.title')}
      back
      footer={
        <Button
          label={mutation.isPending ? t('directory.request.sending') : t('directory.request.submit')}
          loading={mutation.isPending}
          disabled={!parsed.success || mutation.isPending}
          onPress={() => {
            setTouched(true);
            if (parsed.success && !mutation.isPending) mutation.mutate(parsed.data);
          }}
        />
      }>
      <AppText color="muted">{t('directory.request.body')}</AppText>
      {mutation.isError ? <Banner tone="danger" body={t('directory.request.failed')} /> : null}
      <TextField
        label={t('directory.request.name')}
        placeholder={t('directory.request.namePlaceholder')}
        value={name}
        onChangeText={setName}
        onBlur={() => setTouched(true)}
        maxLength={80}
        autoCorrect={false}
        error={nameError}
      />
      <View style={{ gap: space[2] }}>
        <AppText weight="semibold">{t('directory.request.country')}</AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
          {COUNTRIES.map((c) => (
            <Chip key={c} label={t(`directory.country.${c}`)} selected={c === country} onPress={() => setCountry(c)} />
          ))}
        </View>
      </View>
      <View style={{ gap: space[2] }}>
        <AppText weight="semibold">{t('directory.request.category')}</AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
          {CATEGORIES.map((c) => (
            <Chip key={c} label={t(`directory.categoryOne.${c}`)} selected={c === category} onPress={() => setCategory(c)} />
          ))}
        </View>
      </View>
    </Screen>
  );
}
