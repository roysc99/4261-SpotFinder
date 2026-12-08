import { Pressable, StyleSheet } from 'react-native';

import { Text, View } from '@/components/Themed';
import { fonts, useTheme } from '@/constants/theme';

export default function Segmented<T extends string>({
  options,
  value,
  onChange,
  fullWidth = false,
}: {
  options: { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
  fullWidth?: boolean;
}) {
  const colors = useTheme();
  return (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      {options.map((option) => {
        const selected = option.key === value;
        return (
          <Pressable
            key={option.key}
            onPress={() => onChange(option.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={[styles.tab, fullWidth && styles.fullWidthTab, { borderBottomColor: selected ? colors.tint : 'transparent' }]}
          >
            <Text style={[styles.text, { color: selected ? colors.tint : colors.muted }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 12,
  },
  tab: {
    paddingVertical: 10,
    paddingHorizontal: 4,
    marginRight: 24,
    borderBottomWidth: 2,
    marginBottom: -StyleSheet.hairlineWidth,
  },
  text: {
    fontFamily: fonts.hand,
    fontSize: 24,
  },
  fullWidthTab: { flex: 1, marginRight: 0, alignItems: 'center', justifyContent: 'center' },
});
