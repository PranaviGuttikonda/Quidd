/**
 * Quidd design tokens.
 *
 * Given: a mood for the screen (what the current number or a "can I afford it"
 * check means) and light or dark mode.
 * Approach: every colour on screen comes from one tonal family per mood, so the
 * glow, text, bars and buttons always match. Indigo is home base.
 */

export type Mood = 'home' | 'fits' | 'dent' | 'borrow' | 'over';

export interface Palette {
  /** Four glow colours behind the top of the screen. */
  aura: [string, string, string, string];
  auraOpacity: number;
  bg: string;
  ink: string;
  onInk: string;
  hero: string;
  text: string;
  body: string;
  muted: string;
  accent: string;
  bar: string;
  ahead: string;
  dash: string;
  soft: string;
  card: string;
  pill: string;
  composer: string;
  shadow: string;
}

const LIGHT_BASE = {
  auraOpacity: 1,
  bg: '#FFFFFF',
  onInk: '#FFFFFF',
  card: 'rgba(255,255,255,0.90)',
  pill: 'rgba(255,255,255,0.65)',
  composer: '#FFFFFF',
};

const LIGHT: Record<Mood, Palette> = {
  home: {
    ...LIGHT_BASE,
    aura: ['#C8CDF4', '#B8C1EE', '#E3E6FA', '#D2D7F4'],
    ink: '#2B3274', hero: '#2B3274', text: '#22285A', body: '#474E80', muted: '#62689A',
    accent: '#2B3274', bar: '#6268B0', ahead: '#E1E3F5', dash: '#A7ACD8', soft: '#EEEFFA',
    shadow: '#2B3274',
  },
  fits: {
    ...LIGHT_BASE,
    aura: ['#C8CDF4', '#B8C1EE', '#E3E6FA', '#D2D7F4'],
    ink: '#2B3274', hero: '#2B3274', text: '#22285A', body: '#474E80', muted: '#62689A',
    accent: '#2B3274', bar: '#6268B0', ahead: '#E1E3F5', dash: '#A7ACD8', soft: '#EEEFFA',
    shadow: '#2B3274',
  },
  dent: {
    ...LIGHT_BASE,
    aura: ['#B7D5EF', '#A9C7EA', '#DCEAF7', '#C8DCF1'],
    ink: '#163A5C', hero: '#163A5C', text: '#14283B', body: '#3C5468', muted: '#5C7186',
    accent: '#1F5F99', bar: '#4E7598', ahead: '#DCE6F1', dash: '#9DB3CA', soft: '#EAF1F8',
    shadow: '#163A5C',
  },
  borrow: {
    ...LIGHT_BASE,
    aura: ['#FFD3A3', '#FFB99B', '#FFE7C2', '#FFD0B5'],
    ink: '#5A3412', hero: '#5A3412', text: '#45290F', body: '#6B4A2C', muted: '#80603F',
    accent: '#5A3412', bar: '#B8743A', ahead: '#F6E3D1', dash: '#DDB592', soft: '#FBF0E4',
    shadow: '#5A3412',
  },
  over: {
    ...LIGHT_BASE,
    aura: ['#FFB1B8', '#FFC3DA', '#FFD7D2', '#F9B8CF'],
    ink: '#6B1F33', hero: '#6B1F33', text: '#4F1726', body: '#7A3F4E', muted: '#8A5563',
    accent: '#6B1F33', bar: '#B84A63', ahead: '#F7DCE2', dash: '#DFA5B2', soft: '#FCEBEF',
    shadow: '#6B1F33',
  },
};

const DARK_BASE = {
  auraOpacity: 0.6,
  ink: '#E9EDEC',
  onInk: '#08090B',
  hero: '#EDF0F0',
  text: '#EDF0F0',
  body: '#ADB4B5',
  muted: '#868D8F',
  pill: 'rgba(255,255,255,0.06)',
  shadow: '#000000',
};

const OCEAN_DARK = {
  aura: ['#1A3D57', '#1B3050', '#0D2030', '#0F2638'] as Palette['aura'],
  bg: '#07090D', accent: '#9DBEDD', bar: '#4E7598', ahead: '#141B23', dash: '#2C3A49',
  soft: '#121A22', card: 'rgba(16,21,28,0.86)', composer: '#0E1319',
};

const INDIGO_DARK = {
  aura: ['#2C2F5E', '#25295A', '#171933', '#1A1C3B'] as Palette['aura'],
  bg: '#08080E', accent: '#B4B9EC', bar: '#646AA8', ahead: '#17182A', dash: '#323552',
  soft: '#151627', card: 'rgba(20,21,34,0.86)', composer: '#111220',
};

const DARK: Record<Mood, Palette> = {
  home: { ...DARK_BASE, ...INDIGO_DARK },
  fits: { ...DARK_BASE, ...INDIGO_DARK },
  dent: { ...DARK_BASE, ...OCEAN_DARK },
  borrow: {
    ...DARK_BASE,
    aura: ['#33291B', '#2A251C', '#1B1711', '#1F1A13'],
    bg: '#0B0A08', accent: '#DCC29A', bar: '#8F7853', ahead: '#1E1A14', dash: '#403628',
    soft: '#1A1712', card: 'rgba(26,23,18,0.86)', composer: '#14110D',
  },
  over: {
    ...DARK_BASE,
    aura: ['#4F2733', '#45263F', '#2A1620', '#2C1826'],
    bg: '#0C080A', accent: '#E2B0BD', bar: '#985F6F', ahead: '#211519', dash: '#45303A',
    soft: '#1D1317', card: 'rgba(28,19,23,0.86)', composer: '#151013',
  },
};

export function palette(mood: Mood, dark: boolean): Palette {
  return (dark ? DARK : LIGHT)[mood];
}

/** Onest weights, loaded in the root layout. */
export const font = {
  regular: 'Onest_400Regular',
  medium: 'Onest_500Medium',
  semibold: 'Onest_600SemiBold',
  bold: 'Onest_700Bold',
} as const;

/** Type scale: 56 / 18 / 16 / 14 / 12. Nothing smaller than 12. */
export const type = {
  display: { fontSize: 56, lineHeight: 62, letterSpacing: -2, fontFamily: font.semibold },
  title: { fontSize: 18, lineHeight: 24, fontFamily: font.semibold },
  body: { fontSize: 16, lineHeight: 22, fontFamily: font.regular },
  secondary: { fontSize: 14, lineHeight: 20, fontFamily: font.regular },
  caption: { fontSize: 12, lineHeight: 16, fontFamily: font.medium },
} as const;
