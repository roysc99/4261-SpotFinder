import { Platform } from 'react-native';
import { useColorScheme } from '@/hooks/useColorScheme';

// Casual-academic palette: warm paper, ink, burgundy, forest green, highlighter yellow.

const light = {
  text: '#2B2A33', // ink
  background: '#F6F0E4', // paper
  tint: '#8C2F39', // burgundy
  tabIconDefault: '#9A9282',
  tabIconSelected: '#8C2F39',

  surface: '#FFFBF2', // index-card white
  border: '#DDD2BC',
  muted: '#7A7467',
  onTint: '#FFF8EC',
  forest: '#3F5F4A',
  gold: '#B8862B',
  chip: '#EADFC8',
  highlight: '#F2D98B',
  danger: '#D92D35',
};

const dark = {
  text: '#EDE6D6',
  background: '#1C1A17',
  tint: '#D98A8F',
  tabIconDefault: '#8A8272',
  tabIconSelected: '#D98A8F',

  surface: '#26231F',
  border: '#3A352D',
  muted: '#A39B8A',
  onTint: '#1C1A17',
  forest: '#8DB59A',
  gold: '#E0B04F',
  chip: '#33302A',
  highlight: '#5A4A1E',
  danger: '#FF5C5C',
};

export const Colors = { light, dark };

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
  return Colors[useColorScheme()];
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
