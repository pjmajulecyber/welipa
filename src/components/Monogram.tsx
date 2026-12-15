import { Image, View } from 'react-native';

import type { Provider } from '@/api/schemas';
import { useTheme } from '@/theme';

import { AppText } from './AppText';

/**
 * Neutral provider identity. We never draw or imitate provider logos. When a provider-approved
 * asset exists, `logoUrl` fills the image slot; otherwise the monogram shows.
 */
export function Monogram({ provider, name, size = 40 }: { provider?: Provider | null; name?: string; size?: number }) {
  const { colors, radius } = useTheme();
  const label = provider?.shortName ?? name ?? '?';
  const words = label.replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  const initials = (words.length > 1 ? words.slice(0, 2).map((w) => w[0] ?? '').join('') : (words[0] ?? '?').slice(0, 2)).toUpperCase();
  const shape = { width: size, height: size, borderRadius: provider?.kind === 'BANK' ? radius.control : size / 2 };
  if (provider?.logoUrl) {
    return <Image source={{ uri: provider.logoUrl }} style={shape} accessibilityIgnoresInvertColors accessible={false} />;
  }
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[shape, { backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' }]}>
      <AppText variant="meta" weight="bold" color="muted" allowFontScaling={false}>
        {initials}
      </AppText>
    </View>
  );
}
