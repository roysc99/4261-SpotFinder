import { useMemo } from 'react';
import { StyleSheet } from 'react-native';

import { Text, View } from '@/components/Themed';
import { fonts, useTheme, type Palette } from '@/constants/theme';

type AvatarProps = {
  name: string;
  size?: number;
};

function getInitials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

// Monogram style: serif initials on a parchment disc with a thin ring.
export default function Avatar({ name, size = 44 }: AvatarProps) {
  const c = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);

  return (
    <View
      style={[
        styles.circle,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
    >
      <Text style={[styles.initials, { fontSize: size * 0.38 }]}>
        {getInitials(name)}
      </Text>
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    circle: {
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.chip,
      borderWidth: 1.5,
      borderColor: c.tint,
    },
    initials: {
      fontFamily: fonts.serif,
      color: c.tint,
      backgroundColor: 'transparent',
    },
  });
