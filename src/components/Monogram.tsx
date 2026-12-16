import { Image, View } from 'react-native';

import type { Provider } from '@/api/schemas';
import { providerLogos } from '@/assets/optionalAssets';
import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';

/**
 * Neutral provider identity. We never draw or imitate provider logos. When an official logo file is
 * bundled locally (assets/providers, see LOGO-MANIFEST.md) or `logoUrl` is set, it is shown contained
 * inside the same container; otherwise the monogram shows.
 */
/** The fields a monogram needs: a backend Provider or a directory entry adapted to this shape. */
export type MonogramProvider = Pick<Provider, 'id' | 'shortName' | 'kind'> & { logoUrl?: string | null };

/**
 * `fallback="icon"` shows a neutral category glyph instead of initials when no official logo is
 * bundled (used by the provider directory, where initials could read as a made-up logo).
 */
export function Monogram({ provider, name, size = 40, fallback = 'initials' }: { provider?: MonogramProvider | null; name?: string; size?: number; fallback?: 'initials' | 'icon' }) {
  const { colors, radius } = useTheme();
  const label = provider?.shortName ?? name ?? '?';
  const words = label.replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  const initials = (words.length > 1 ? words.slice(0, 2).map((w) => w[0] ?? '').join('') : (words[0] ?? '?').slice(0, 2)).toUpperCase();
  const shape = { width: size, height: size, borderRadius: provider?.kind === 'BANK' ? radius.control : size / 2 };
  const localLogo = provider ? providerLogos[provider.id] : undefined;
  if (provider?.logoUrl && !localLogo) {
    return <Image source={{ uri: provider.logoUrl }} style={shape} accessibilityIgnoresInvertColors accessible={false} />;
  }
  // Inset so a contained logo never touches a round container's edge.
  const inner = provider?.kind === 'BANK' ? size - 8 : Math.round(size * 0.72);
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[shape, { backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' }]}>
      {localLogo ? (
        <Image source={localLogo} style={{ width: inner, height: inner }} resizeMode="contain" accessibilityIgnoresInvertColors accessible={false} />
      ) : fallback === 'icon' ? (
        <Icon name={provider?.kind === 'BANK' ? 'business-outline' : 'phone-portrait-outline'} size={Math.round(size * 0.45)} color="muted" />
      ) : (
        <AppText variant="meta" weight="bold" color="muted" allowFontScaling={false}>
          {initials}
        </AppText>
      )}
    </View>
  );
}
