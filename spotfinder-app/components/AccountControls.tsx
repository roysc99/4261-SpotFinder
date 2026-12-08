import { ActivityIndicator, Pressable, StyleSheet, TextInput, type TextInputProps } from 'react-native';
import { Text, View } from './Themed';
import { fonts, radius, useTheme } from '@/constants/theme';

export function AccountField({ label, style, ...props }: TextInputProps & { label: string }) {
  const colors = useTheme();
  return (
    <View style={styles.field}>
      <Text style={{ color: colors.muted, fontSize: 13, fontWeight: '600' }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        selectionColor={colors.tint}
        {...props}
        style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }, style]}
      />
    </View>
  );
}

export function AccountButton({ title, onPress, busy = false, disabled = false, outline = false }: {
  title: string;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
  outline?: boolean;
}) {
  const colors = useTheme();
  const isDisabled = busy || disabled;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy }}
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [styles.button, {
        backgroundColor: outline ? 'transparent' : colors.tint, borderColor: colors.tint,
        opacity: pressed || isDisabled ? 0.6 : 1,
      }]}
    >
      {busy && <ActivityIndicator color={outline ? colors.tint : colors.onTint} />}
      <Text style={{ color: outline ? colors.tint : colors.onTint, fontFamily: fonts.serif, fontSize: 16 }}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8, backgroundColor: 'transparent' },
  input: { borderWidth: 1, borderRadius: radius.md, padding: 14, fontSize: 16, minHeight: 50 },
  button: { minHeight: 50, borderRadius: radius.md, borderWidth: 1.5, padding: 14, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 10 },
});
