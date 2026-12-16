import makeQr from 'qrcode-generator';
import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { useTheme } from '@/theme';

/** Builds one SVG path for all dark modules. Exported for tests. */
export function qrPath(payload: string): { size: number; d: string } {
  const qr = makeQr(0, 'M');
  qr.addData(payload, 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return { size: n, d };
}

/** A scannable QR code. Always dark on white (theme tokens qrInk/qrPaper), with a 4-module quiet zone. */
export function QrCode({ payload, size = 220, accessibilityLabel }: { payload: string; size?: number; accessibilityLabel: string }) {
  const { colors, radius } = useTheme();
  const { size: n, d } = useMemo(() => qrPath(payload), [payload]);
  const quiet = 4;
  const total = n + quiet * 2;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel} style={{ backgroundColor: colors.qrPaper, borderRadius: radius.control, alignSelf: 'center' }}>
      <Svg width={size} height={size} viewBox={`${-quiet} ${-quiet} ${total} ${total}`}>
        <Rect x={-quiet} y={-quiet} width={total} height={total} fill={colors.qrPaper} />
        <Path d={d} fill={colors.qrInk} />
      </Svg>
    </View>
  );
}
