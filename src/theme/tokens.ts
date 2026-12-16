/**
 * Design tokens. Screens and components read these through `useTheme()`;
 * never hard-code colours elsewhere.
 */

export type ColorTokens = {
  background: string;
  surface: string;
  surfaceAlt: string;
  ink: string;
  muted: string;
  line: string;
  primary: string;
  onPrimary: string;
  primarySoft: string;
  success: string;
  successSoft: string;
  pending: string;
  pendingSoft: string;
  checking: string;
  checkingSoft: string;
  danger: string;
  dangerSoft: string;
  focus: string;
  scrim: string;
  /** QR codes stay dark-on-white in both themes so every scanner can read them. */
  qrInk: string;
  qrPaper: string;
};

export const lightColors: ColorTokens = {
  background: '#F3F4F6',
  surface: '#FFFFFF',
  surfaceAlt: '#F8F7F9',
  ink: '#17131C',
  muted: '#5C5664',
  line: '#DDDAE1',
  primary: '#4A1B4F',
  onPrimary: '#FFFFFF',
  primarySoft: '#F1E8F2',
  success: '#12694A',
  successSoft: '#E2F1EA',
  pending: '#855400',
  pendingSoft: '#FAEFDB',
  checking: '#2F5577',
  checkingSoft: '#E3EBF3',
  danger: '#B3261E',
  dangerSoft: '#FAE4E2',
  focus: '#4A1B4F',
  scrim: 'rgba(23,19,28,0.45)',
  qrInk: '#000000',
  qrPaper: '#FFFFFF',
};

/** Matching dark theme. Values chosen for WCAG AA on `surface` and `background`. */
export const darkColors: ColorTokens = {
  background: '#141217',
  surface: '#1F1B23',
  surfaceAlt: '#27222C',
  ink: '#F4F2F6',
  muted: '#B2ACB9',
  line: '#3A3441',
  primary: '#DDBFE1',
  onPrimary: '#2C0E30',
  primarySoft: '#3A2540',
  success: '#6FD3A6',
  successSoft: '#163428',
  pending: '#F2BE63',
  pendingSoft: '#3A2C12',
  checking: '#9CC2E6',
  checkingSoft: '#1C2C3B',
  danger: '#F59B93',
  dangerSoft: '#3E1D1B',
  focus: '#DDBFE1',
  scrim: 'rgba(0,0,0,0.6)',
  qrInk: '#000000',
  qrPaper: '#FFFFFF',
};

/** 4-point grid. */
export const space = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
} as const;

export const radius = {
  surface: 12,
  control: 10,
  pill: 999,
} as const;

export const fonts = {
  regular: 'Figtree_400Regular',
  medium: 'Figtree_500Medium',
  semibold: 'Figtree_600SemiBold',
  bold: 'Figtree_700Bold',
  extrabold: 'Figtree_800ExtraBold',
} as const;

export type FontWeightName = keyof typeof fonts;

/** Type scale. Body is never below 16. `meta` (14) is reserved for timestamps and helper lines. */
export const type = {
  display: { fontSize: 32, lineHeight: 40 },
  title: { fontSize: 24, lineHeight: 32 },
  heading: { fontSize: 20, lineHeight: 28 },
  subheading: { fontSize: 18, lineHeight: 24 },
  body: { fontSize: 16, lineHeight: 24 },
  meta: { fontSize: 14, lineHeight: 20 },
  amountLarge: { fontSize: 32, lineHeight: 40 },
  amount: { fontSize: 18, lineHeight: 24 },
} as const;

export type TypeVariant = keyof typeof type;

/** Minimum touch target in dp. */
export const touch = 48;

/**
 * Home screen palette, sampled from docs/design/home-reference.png with
 * scripts/sample-home-colours.py (see docs/design/home-spec.md). The header and balance
 * card stay purple in both themes; cards, tiles and text adapt.
 */
export type HomePalette = {
  pageBg: string;
  headerTop: string;
  headerBottom: string;
  headerSwirl: string;
  headerSwirlLight: string;
  headerWave: string;
  headerWaveFade: string;
  onHeader: string;
  onHeaderMuted: string;
  notificationDot: string;
  avatarBg: string;
  avatarRing: string;
  avatarInk: string;
  cardTop: string;
  cardMid: string;
  cardBottom: string;
  cardSheen: string;
  cardBorder: string;
  cardShadow: string;
  onCard: string;
  onCardMuted: string;
  pillBg: string;
  pillBorder: string;
  coverageOkBg: string;
  coverageOkInk: string;
  coverageSomeBg: string;
  coverageSomeInk: string;
  heading: string;
  link: string;
  name: string;
  meta: string;
  currencyLabel: string;
  amount: string;
  chevron: string;
  accountTintLavender: string;
  accountTintPink: string;
  accountTintBlue: string;
  accountTintWallet: string;
  accountBorderLavender: string;
  accountBorderPink: string;
  accountBorderBlue: string;
  accountBorderWallet: string;
  tileBg: string;
  tileShadow: string;
  tileGreen: string;
  tileRed: string;
  tileBlueInk: string;
  tileNeutralInk: string;
  walletIcon: string;
  connectedBg: string;
  connectedInk: string;
  outlineBorder: string;
  outlineInk: string;
  quickSendBg: string;
  quickSendIcon: string;
  quickReceiveBg: string;
  quickReceiveIcon: string;
  quickScanBg: string;
  quickScanIcon: string;
  quickActivityBg: string;
  quickActivityIcon: string;
  quickActivityInk: string;
  quickInk: string;
  tabBarBg: string;
  tabBarBorder: string;
  tabActive: string;
  tabInactive: string;
  tabIndicator: string;
};

export const homeLight: HomePalette = {
  pageBg: '#FAFAFE',
  headerTop: '#4C0269',
  headerBottom: '#43025C',
  headerSwirl: '#7D168D',
  headerSwirlLight: '#AD41B7',
  headerWave: '#C366CF',
  headerWaveFade: '#F3E6F6',
  onHeader: '#FFFFFF',
  onHeaderMuted: '#FFE4FF',
  notificationDot: '#FB2C56',
  avatarBg: '#F1E8F2',
  avatarRing: '#FFFFFF',
  avatarInk: '#4A1B4F',
  cardTop: '#6A027E',
  cardMid: '#45025D',
  cardBottom: '#39014F',
  cardSheen: '#9225A0',
  cardBorder: 'rgba(214,150,222,0.55)',
  cardShadow: '#5E0374',
  onCard: '#FFFFFF',
  onCardMuted: '#FFEDFF',
  pillBg: '#5C0D6E',
  pillBorder: 'rgba(255,255,255,0.10)',
  coverageOkBg: '#B9F3C4',
  coverageOkInk: '#0A7A30',
  coverageSomeBg: '#FAEFDB',
  coverageSomeInk: '#855400',
  heading: '#07023A',
  link: '#5F098D',
  name: '#080136',
  meta: '#281263',
  currencyLabel: '#190555',
  amount: '#06013B',
  chevron: '#0E0244',
  accountTintLavender: '#F9F2FE',
  accountTintPink: '#FDEFFB',
  accountTintBlue: '#EFF3FF',
  accountTintWallet: '#F6EAFC',
  accountBorderLavender: '#EBDFF0',
  accountBorderPink: '#F4E0EC',
  accountBorderBlue: '#DEE3F1',
  accountBorderWallet: '#EFDFF7',
  tileBg: '#FFFFFF',
  tileShadow: '#4A1B4F',
  tileGreen: '#00A43B',
  tileRed: '#F80328',
  tileBlueInk: '#0252BC',
  tileNeutralInk: '#4A1B4F',
  walletIcon: '#49026B',
  connectedBg: '#D4F8DE',
  // Sampled #159C3E fails WCAG AA (3.1:1) on the pill at this size; darkened to pass (5.1:1).
  connectedInk: '#0B7431',
  outlineBorder: '#5C1980',
  outlineInk: '#590889',
  quickSendBg: '#E7E9FB',
  quickSendIcon: '#550AB6',
  quickReceiveBg: '#E7F7EB',
  quickReceiveIcon: '#089E3C',
  quickScanBg: '#F2E3F8',
  quickScanIcon: '#7B09A8',
  quickActivityBg: '#FEF3E4',
  quickActivityIcon: '#FA9818',
  quickActivityInk: '#7F320B',
  quickInk: '#060435',
  tabBarBg: '#FEFEFE',
  tabBarBorder: '#E7E5EF',
  tabActive: '#5D028F',
  tabInactive: '#432A74',
  tabIndicator: '#640B98',
};

/** Dark theme: same purple header and card; surfaces and text adapted for contrast (not inverted). */
export const homeDark: HomePalette = {
  ...homeLight,
  pageBg: '#141217',
  headerWave: '#7A2F86',
  headerWaveFade: '#2A1A30',
  avatarBg: '#3A2540',
  avatarInk: '#F4E6F6',
  cardShadow: '#000000',
  coverageOkInk: '#0A6B2B',
  heading: '#F4F2F6',
  link: '#E3B8F0',
  name: '#F4F2F6',
  meta: '#C9BFD6',
  currencyLabel: '#C9BFD6',
  amount: '#F4F2F6',
  chevron: '#C9BFD6',
  accountTintLavender: '#231C2B',
  accountTintPink: '#2A1C28',
  accountTintBlue: '#1B2232',
  accountTintWallet: '#271D2E',
  accountBorderLavender: '#3A3146',
  accountBorderPink: '#43303F',
  accountBorderBlue: '#2E3A52',
  accountBorderWallet: '#3D3049',
  tileBg: '#FFFFFF',
  tileShadow: '#000000',
  walletIcon: '#D9A6F0',
  connectedBg: '#163428',
  connectedInk: '#7FE0B0',
  outlineBorder: '#C99BE0',
  outlineInk: '#E3B8F0',
  quickSendBg: '#25233F',
  quickSendIcon: '#B6A6FF',
  quickReceiveBg: '#16301F',
  quickReceiveIcon: '#6FD3A6',
  quickScanBg: '#2E2139',
  quickScanIcon: '#D9A6F0',
  quickActivityBg: '#3A2C17',
  quickActivityIcon: '#F7B45A',
  quickActivityInk: '#F7C98A',
  quickInk: '#F4F2F6',
  tabBarBg: '#1F1B23',
  tabBarBorder: '#3A3441',
  tabActive: '#E3B8F0',
  tabInactive: '#B2ACB9',
  tabIndicator: '#E3B8F0',
};

export type Theme = {
  scheme: 'light' | 'dark';
  colors: ColorTokens;
  space: typeof space;
  radius: typeof radius;
  fonts: typeof fonts;
  type: typeof type;
  touch: number;
  home: HomePalette;
};

export const lightTheme: Theme = { scheme: 'light', colors: lightColors, space, radius, fonts, type, touch, home: homeLight };
export const darkTheme: Theme = { scheme: 'dark', colors: darkColors, space, radius, fonts, type, touch, home: homeDark };
