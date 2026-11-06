import { Pressable, StyleSheet } from 'react-native';

import { Text, View } from '@/components/Themed';
import { fonts, useTheme } from '@/constants/theme';

type Option<T extends string> = { key: T; label: string };

// Journal-style underlined tabs (replaces the boxed segmented control).
export default function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Option<T>[];
  value: T;
  onChange: (key: T) => void;
}) {
  const c = useTheme();
  return (
    <View style={[styles.row, { borderBottomColor: c.border }]}>
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[styles.tab, { borderBottomColor: active ? c.tint : 'transparent' }]}
          >
            <Text style={[styles.text, { color: active ? c.tint : c.muted }]}>{o.label}</Text>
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
});
