import { Text as NativeText, View as NativeView, type TextProps, type ViewProps } from 'react-native';
import { useTheme } from '@/constants/theme';

export function Text({ style, ...props }: TextProps) {
  const colors = useTheme();
  return <NativeText style={[{ color: colors.text }, style]} {...props} />;
}

export function View({ style, ...props }: ViewProps) {
  const colors = useTheme();
  return <NativeView style={[{ backgroundColor: colors.background }, style]} {...props} />;
}
