import { StyleSheet } from 'react-native';

import { Text, View } from '@/components/Themed';
import { fonts, useTheme } from '@/constants/theme';

export default function Avatar({ name, size = 44 }: {
  name: string;
  size?: number;
}) {
  const colors = useTheme();
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  return (
    <View
      style={[
        styles.circle,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.chip, borderColor: colors.tint },
      ]}
    >
      <Text style={[styles.initials, { fontSize: size * 0.38, color: colors.tint }]}>
        {initials}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  initials: {
    fontFamily: fonts.serif,
    backgroundColor: 'transparent',
  },
});
