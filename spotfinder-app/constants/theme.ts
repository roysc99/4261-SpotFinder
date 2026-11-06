import { Platform } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';

// Loaded in app/_layout.tsx from @expo-google-fonts.
// Fraunces = soft, slightly wonky serif; Caveat = handwritten accents.
export const fonts = {
  serif: 'Fraunces_700Bold',
  serifRegular: 'Fraunces_400Regular',
  serifItalic: 'Fraunces_400Regular_Italic',
  hand: 'Caveat_700Bold',
};

export const radius = { sm: 8, md: 12, lg: 16 };

export type Palette = typeof Colors.light;

export function useTheme(): Palette {
  const scheme = useColorScheme();
  return Colors[scheme === 'dark' ? 'dark' : 'light'];
}

// Soft "paper card" shadow, used sparingly.
export const cardShadow = Platform.select({
  ios: {
    shadowColor: '#3b2f1e',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  android: { elevation: 2 },
  default: {},
});
