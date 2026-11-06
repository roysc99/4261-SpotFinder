import { View as RNView, StyleSheet } from 'react-native';

import { Text } from '@/components/Themed';
import { useTheme } from '@/constants/theme';

// Supports halves (and any fraction) by clipping a gold star over a faint one.
export default function Stars({
  rating,
  size = 15,
  showNumber = false,
}: {
  rating: number;
  size?: number;
  showNumber?: boolean;
}) {
  const c = useTheme();
  return (
    <RNView style={styles.row} accessibilityLabel={`${rating} out of 5 stars`}>
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, rating - i));
        return (
          <RNView key={i} style={{ width: size + 2, height: size + 4 }}>
            <Text style={[styles.star, { fontSize: size, color: c.border }]}>★</Text>
            <RNView style={[styles.clip, { width: (size + 2) * fill }]}>
              <Text style={[styles.star, { fontSize: size, color: c.gold }]}>★</Text>
            </RNView>
          </RNView>
        );
      })}
      {showNumber ? (
        <Text style={[styles.number, { color: c.muted }]}>{rating.toFixed(1)}</Text>
      ) : null}
    </RNView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'transparent' },
  star: { position: 'absolute', left: 0, top: 0, backgroundColor: 'transparent' },
  clip: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },
  number: { fontSize: 13, marginLeft: 6 },
});
