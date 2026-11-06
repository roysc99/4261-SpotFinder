import { StyleSheet, TextInput, type TextInputProps } from 'react-native';

import { radius, useTheme } from '@/constants/theme';

export default function SearchField(props: TextInputProps) {
  const c = useTheme();
  return (
    <TextInput
      placeholderTextColor={c.muted}
      autoCorrect={false}
      autoCapitalize="none"
      clearButtonMode="while-editing"
      returnKeyType="search"
      {...props}
      style={[
        styles.input,
        { backgroundColor: c.surface, borderColor: c.border, color: c.text },
        props.style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    height: 44,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    fontSize: 15,
    marginBottom: 12,
  },
});
