import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { Text, View } from '@/components/Themed';
import { radius, useTheme, type Palette } from '@/constants/theme';
import { accountError, useAuth } from '@/contexts/AuthContext';
import { deleteReview } from '@/lib/accountApi';

type Props = { placeId: string; disabled?: boolean; onDeleted: () => void; onBusyChange?: (busy: boolean) => void };

export default function DeleteReviewButton({ placeId, disabled = false, onDeleted, onBusyChange }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef(false);
  const { refreshProfile } = useAuth();
  const c = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);

  const remove = async () => {
    if (pending.current || disabled) return;
    pending.current = true;
    setDeleting(true); setError(null); onBusyChange?.(true);
    try {
      await deleteReview(placeId);
      void refreshProfile();
      onDeleted();
    } catch (err) { setError(accountError(err)); }
    finally { pending.current = false; setDeleting(false); onBusyChange?.(false); }
  };

  return <View style={s.content}>
    {confirming ? <>
      <Text style={s.caption}>Delete this review and its likes and comments?</Text>
      <View style={s.actions}>
        <Pressable accessibilityRole="button" accessibilityLabel="Confirm delete review" accessibilityState={{ disabled: disabled || deleting, busy: deleting }} disabled={disabled || deleting} onPress={() => void remove()} style={({ pressed }) => [s.button, s.destructive, (pressed || disabled || deleting) && s.dimmed]}>
          {deleting ? <ActivityIndicator color={c.onTint} /> : <Text style={s.destructiveText}>Delete review</Text>}
        </Pressable>
        <Pressable accessibilityRole="button" disabled={disabled || deleting} onPress={() => { setConfirming(false); setError(null); }} style={({ pressed }) => [s.button, (pressed || disabled || deleting) && s.dimmed]}>
          <Text style={s.cancelText}>Cancel</Text>
        </Pressable>
      </View>
    </> : <Pressable accessibilityRole="button" disabled={disabled} onPress={() => setConfirming(true)} style={({ pressed }) => [s.deleteLink, (pressed || disabled) && s.dimmed]}>
      <Text style={s.deleteText}>Delete review</Text>
    </Pressable>}
    {error && <Text accessibilityRole="alert" style={s.deleteText}>{error}</Text>}
  </View>;
}

const makeStyles = (c: Palette) => StyleSheet.create({
  content: { gap: 6, backgroundColor: 'transparent' },
  caption: { color: c.muted, fontSize: 13, lineHeight: 19 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, backgroundColor: 'transparent' },
  button: { minHeight: 44, paddingHorizontal: 14, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, justifyContent: 'center', alignItems: 'center' },
  destructive: { backgroundColor: c.danger, borderColor: c.danger },
  destructiveText: { color: c.onTint, fontSize: 13, fontWeight: '600' },
  cancelText: { color: c.text, fontSize: 13 },
  deleteLink: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  deleteText: { color: c.danger, fontSize: 13, lineHeight: 19 },
  dimmed: { opacity: 0.5 },
});
