import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';

import type { KycDocumentSide } from '@/api/schemas';
import { AppText, Banner, Button, Card, Divider, Icon, Screen } from '@/components';
import { errorMessage } from '@/lib/errorMessage';
import { useTheme } from '@/theme';

import { useKycDraft, useKycStatus, useUploadKycDocument } from './hooks';

export function KycDocumentsScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const status = useKycStatus();
  const upload = useUploadKycDocument();
  const docType = useKycDraft((s) => s.docType);
  const [busySide, setBusySide] = useState<KycDocumentSide | null>(null);
  const [cameraDenied, setCameraDenied] = useState(false);

  const sides: KycDocumentSide[] = docType === 'PASSPORT' ? ['FRONT', 'SELFIE'] : ['FRONT', 'BACK', 'SELFIE'];
  const received = new Set(status.data?.documentsReceived ?? []);
  const complete = sides.every((s) => received.has(s));

  /** WEB PREVIEW: browsers can't open the camera here, so a file picker is used instead. */
  const capture = async (side: KycDocumentSide, fromLibrary = false) => {
    setBusySide(side);
    try {
      let result: ImagePicker.ImagePickerResult;
      if (Platform.OS === 'web' || fromLibrary) {
        result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
      } else {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setCameraDenied(true);
          return;
        }
        result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7, cameraType: side === 'SELFIE' ? ImagePicker.CameraType.front : ImagePicker.CameraType.back });
      }
      const uri = result.canceled ? null : result.assets[0]?.uri;
      if (uri) await upload.mutateAsync({ side, uri });
    } finally {
      setBusySide(null);
    }
  };

  return (
    <Screen
      title={t('kyc.docsTitle')}
      back
      footer={<Button label={t('kyc.submit')} disabled={!complete} onPress={() => router.replace('/kyc')} />}>
      <AppText color="muted">{t('kyc.docsBody')}</AppText>
      <Card padded={false}>
        {sides.map((side, i) => {
          const done = received.has(side);
          return (
            <View key={side}>
              {i > 0 ? <Divider inset={space[4]} /> : null}
              <View style={{ padding: space[4], gap: space[3] }}>
                <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-start' }}>
                  <Icon name={done ? 'checkmark-circle' : side === 'SELFIE' ? 'person-outline' : 'id-card-outline'} color={done ? 'success' : 'muted'} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText weight="semibold">{t(`kyc.side.${side}`)}</AppText>
                    <AppText variant="meta" color={done ? 'success' : 'muted'}>
                      {done ? t('kyc.received') : t(`kyc.sideHint.${side}`)}
                    </AppText>
                  </View>
                </View>
                <Button
                  variant="secondary"
                  icon="camera-outline"
                  label={done ? t('kyc.retake') : t('kyc.take')}
                  loading={busySide === side}
                  disabled={busySide !== null && busySide !== side}
                  onPress={() => void capture(side)}
                />
              </View>
            </View>
          );
        })}
      </Card>
      {cameraDenied ? (
        <Banner
          tone="neutral"
          body={t('kyc.cameraDenied')}
          action={<Button variant="ghost" compact block={false} label={t('kyc.choosePhoto')} onPress={() => void capture(sides.find((s) => !received.has(s)) ?? 'FRONT', true)} />}
        />
      ) : null}
      {upload.isError ? <Banner tone="danger" body={errorMessage(upload.error, t)} /> : null}
    </Screen>
  );
}
