import { ActivityIndicator, Pressable, StyleSheet, TextInput, type TextInputProps } from 'react-native';
import { Text, View } from './Themed';
import { fonts, radius, useTheme } from '@/constants/theme';

export function AccountField({ label, ...props }: TextInputProps & { label: string }) {
  const c = useTheme();
  return (
    <View style={styles.field}>
      <Text style={{ color: c.muted, fontSize: 13, fontWeight: '600' }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.muted}
        selectionColor={c.tint}
        {...props}
        style={[styles.input, { backgroundColor: c.surface, borderColor: c.border, color: c.text }, props.style]}
      />
    </View>
  );
}

export function AccountButton({ title, onPress, busy = false, disabled = false, outline = false }: {
  title: string; onPress: () => void; busy?: boolean; disabled?: boolean; outline?: boolean;
}) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: busy || disabled, busy }}
      onPress={onPress}
      disabled={busy || disabled}
      style={({ pressed }) => [styles.button, {
        backgroundColor: outline ? 'transparent' : c.tint, borderColor: c.tint,
        opacity: pressed || busy || disabled ? 0.6 : 1,
      }]}
    >
      {busy && <ActivityIndicator color={outline ? c.tint : c.onTint} />}
      <Text style={{ color: outline ? c.tint : c.onTint, fontFamily: fonts.serif, fontSize: 16 }}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8, backgroundColor: 'transparent' },
  input: { borderWidth: 1, borderRadius: radius.md, padding: 14, fontSize: 16, minHeight: 50 },
  button: { minHeight: 50, borderRadius: radius.md, borderWidth: 1.5, padding: 14, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 10 },
});
