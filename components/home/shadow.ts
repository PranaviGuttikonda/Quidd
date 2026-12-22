import { Platform, ViewStyle } from 'react-native';
import { Palette } from '@/theme/quidd';

/** Soft, tinted card shadow; stronger in dark mode where it reads as depth. */
export function cardShadow(p: Palette): ViewStyle {
  const dark = p.shadow === '#000000';
  return Platform.select<ViewStyle>({
    ios: {
      shadowColor: p.shadow,
      shadowOpacity: dark ? 0.45 : 0.1,
      shadowRadius: dark ? 24 : 20,
      shadowOffset: { width: 0, height: 10 },
    },
    android: { elevation: 6 },
    default: {},
  }) as ViewStyle;
}
