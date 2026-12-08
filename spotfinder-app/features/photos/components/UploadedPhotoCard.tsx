import { Link } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet } from 'react-native';
import { Text, View } from '@/components/Themed';
import { cardShadow, fonts, radius, useTheme, type Palette } from '@/constants/theme';
import type { UploadedPhoto } from '@/features/photos/api';

export default function UploadedPhotoCard({ photo, disabled, onDelete }: {
  photo: UploadedPhoto; disabled: boolean; onDelete: (photo: UploadedPhoto) => Promise<void>;
}) {
  const [status, setStatus] = useState<'idle' | 'confirming' | 'deleting'>('idle');
  const confirming = status !== 'idle';
  const deleting = status === 'deleting';
  const [imageFailed, setImageFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef(false);
  const mounted = useRef(false);
  const c = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const remove = async () => {
    if (pending.current || disabled) return;
    pending.current = true;
    setStatus('deleting');
    setError(null);
    try {
      await onDelete(photo);
    } catch (err) {
      if (mounted.current) setError(err instanceof Error ? err.message : 'Could not delete this photo. Please try again.');
    } finally {
      pending.current = false;
      if (mounted.current) setStatus('confirming');
    }
  };

  return <View style={s.card}>
    <Link href={{ pathname: '/place/[id]', params: { id: photo.placeId, name: photo.placeName } }} asChild>
      <Pressable accessibilityRole="link" style={s.placeLink}>
        <Text style={s.place}>{photo.placeName}</Text>
      </Pressable>
    </Link>
    {imageFailed ? <View style={s.imageFallback}>
      <Text style={s.caption}>This image could not be displayed.</Text>
    </View> : <Image
      source={{ uri: photo.imageUrl }}
      accessibilityLabel={`Photo of ${photo.placeName}`}
      resizeMode="contain"
      style={s.image}
      onError={() => setImageFailed(true)}
    />}
    {confirming ? <>
      <Text style={s.caption}>Delete this photo?</Text>
      <View style={s.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Confirm delete photo"
          accessibilityState={{ disabled: disabled || deleting, busy: deleting }}
          disabled={disabled || deleting}
          onPress={() => void remove()}
          style={({ pressed }) => [s.button, s.destructive, (pressed || disabled || deleting) && s.dimmed]}
        >{deleting ? <ActivityIndicator color={c.onTint} /> : <Text style={s.destructiveText}>Delete photo</Text>}</Pressable>
        <Pressable accessibilityRole="button" disabled={disabled || deleting} onPress={() => { setStatus('idle'); setError(null); }} style={({ pressed }) => [s.button, (pressed || disabled || deleting) && s.dimmed]}>
          <Text>Cancel</Text>
        </Pressable>
      </View>
    </> : <Pressable accessibilityRole="button" disabled={disabled} onPress={() => setStatus('confirming')} style={({ pressed }) => [s.deleteLink, (pressed || disabled) && s.dimmed]}>
      <Text style={s.deleteText}>Delete photo</Text>
    </Pressable>}
    {error && <Text accessibilityRole="alert" style={s.deleteText}>{error}</Text>}
  </View>;
}

const makeStyles = (c: Palette) => StyleSheet.create({
  card: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderLeftWidth: 4, borderLeftColor: c.tint, borderRadius: radius.md, padding: 16, gap: 8, ...cardShadow },
  placeLink: { minHeight: 32, justifyContent: 'center' },
  place: { fontFamily: fonts.serif, fontSize: 18 },
  image: { width: '100%', height: 240, borderRadius: radius.sm, backgroundColor: c.chip },
  imageFallback: { minHeight: 120, justifyContent: 'center', alignItems: 'center', borderRadius: radius.sm, backgroundColor: c.chip },
  caption: { color: c.muted, fontSize: 13, lineHeight: 19 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, backgroundColor: 'transparent' },
  button: { minHeight: 44, paddingHorizontal: 14, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, justifyContent: 'center', alignItems: 'center' },
  destructive: { backgroundColor: c.danger, borderColor: c.danger },
  destructiveText: { color: c.onTint, fontSize: 13, fontWeight: '600' },
  deleteLink: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  deleteText: { color: c.danger, fontSize: 13, lineHeight: 19 },
  dimmed: { opacity: 0.5 },
});
