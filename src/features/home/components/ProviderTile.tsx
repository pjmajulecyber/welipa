import { Image, View } from 'react-native';

import type { Provider } from '@/api/schemas';
import { providerLogos } from '@/assets/optionalAssets';
import { AppText } from '@/components';
import { useTheme } from '@/theme';

type TileStyle = 'green' | 'red' | 'blue' | 'neutral';
/**
 * Tile colours from the reference. We never draw provider logos: when an official logo file is
 * bundled (see assets/providers/LOGO-MANIFEST.md) it is shown contained in the same tile, otherwise a letter.
 */
const STYLE: Record<string, TileStyle> = { 'mpesa-tz': 'green', 'airtel-tz': 'red', 'crdb-tz': 'blue' };

export function ProviderTile({ provider }: { provider?: Provider }) {
  const { home, fonts } = useTheme();
  const logo = provider ? providerLogos[provider.id] : undefined;
  const style = (provider && STYLE[provider.id]) ?? 'neutral';
  const letter = (provider?.shortName ?? provider?.name ?? '?').charAt(0).toUpperCase();
  const fill = style === 'red' && !logo ? home.tileRed : home.tileBg;
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{
        width: 35,
        height: 35,
        borderRadius: 8,
        backgroundColor: fill,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: home.tileShadow,
        shadowOpacity: 0.08,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 1 },
        elevation: 1,
      }}>
      {logo ? (
        <Image source={logo} style={{ width: 29, height: 29 }} resizeMode="contain" accessible={false} />
      ) : style === 'green' ? (
        <View style={{ width: 28, height: 28, borderRadius: 7, backgroundColor: home.tileGreen, alignItems: 'center', justifyContent: 'center' }}>
          <Letter value={letter} color={home.onCard} font={fonts.extrabold} />
        </View>
      ) : (
        <Letter value={letter} color={style === 'red' ? home.onCard : style === 'blue' ? home.tileBlueInk : home.tileNeutralInk} font={fonts.extrabold} />
      )}
    </View>
  );
}

function Letter({ value, color, font }: { value: string; color: string; font: string }) {
  return (
    <AppText allowFontScaling={false} style={{ fontFamily: font, fontSize: 17, lineHeight: 20, color }}>
      {value}
    </AppText>
  );
}
