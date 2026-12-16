import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { useTheme } from '@/theme';

/**
 * The purple header with its soft wave shapes. Drawn in a 393-wide design space (the reference
 * screen) with the status bar area included, then stretched to the real width. Four flat
 * shapes with gradients: cheap to draw on low-end Android phones.
 */
export const HEADER_DESIGN_HEIGHT = 200;

export function HeaderBackground({ width, top }: { width: number; top: number }) {
  const { home } = useTheme();
  // The reference has a 47 dp status bar; shift the shapes so they keep their place under any inset.
  const shift = top - 47;
  const height = HEADER_DESIGN_HEIGHT + shift;
  return (
    <Svg width={width} height={height} viewBox={`0 ${-shift} 393 ${height}`} preserveAspectRatio="none" style={{ position: 'absolute', top: 0, left: 0 }}>
      <Defs>
        <LinearGradient id="wave" x1="0" y1="86" x2="0" y2="190" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={home.headerWave} />
          <Stop offset="0.62" stopColor={home.headerWave} />
          <Stop offset="1" stopColor={home.pageBg} />
        </LinearGradient>
        <LinearGradient id="base" x1="0" y1="0" x2="0" y2="130" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={home.headerTop} />
          <Stop offset="1" stopColor={home.headerBottom} />
        </LinearGradient>
        <LinearGradient id="swirl" x1="393" y1="0" x2="60" y2="140" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={home.headerSwirl} />
          <Stop offset="0.6" stopColor={home.headerSwirl} />
          <Stop offset="1" stopColor={home.headerSwirlLight} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y={-shift} width="393" height={height} fill={home.pageBg} />
      <Path d="M0,86 C40,90 90,104 150,124 L150,200 L0,200 Z" fill="url(#wave)" />
      <Path d="M0,0 H393 V104 C350,110 300,128 240,140 C170,152 90,120 40,100 C25,94 12,90 0,90 Z" fill="url(#base)" />
      <Path d="M242,0 H393 V104 C350,110 300,128 240,140 C170,152 95,138 34,112 C90,116 145,108 180,92 C212,76 222,36 242,0 Z" fill="url(#swirl)" />
    </Svg>
  );
}
