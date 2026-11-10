import { Link, router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet } from 'react-native';

import { AccountButton, AccountField } from '@/components/AccountControls';
import DeleteReviewButton from '@/components/DeleteReviewButton';
import { Text, View } from '@/components/Themed';
import { REVIEW_CATEGORIES } from '@/constants/reviews';
import { cardShadow, fonts, radius, useTheme, type Palette } from '@/constants/theme';
import { accountError, useAuth } from '@/contexts/AuthContext';
import { fetchPlaceActivity, saveReview, type ReviewRatings, type ReviewVisibility } from '@/lib/accountApi';

const EMPTY_RATINGS: ReviewRatings = { seating: 0, outlets: 0, wifi: 0, quietness: 0 };
const VISIBILITY_OPTIONS: { value: ReviewVisibility; label: string }[] = [
  { value: 'public', label: 'Public' },
  { value: 'friends', label: 'Friends only' },
];

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default function ReviewScreen() {
  const params = useLocalSearchParams<{ id?: string | string[]; name?: string | string[] }>();
  const id = first(params.id);
  const name = first(params.name) || 'This place';
  const { refreshProfile } = useAuth();
  const c = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);
  const [ratings, setRatings] = useState<ReviewRatings>({ ...EMPTY_RATINGS });
  const [notes, setNotes] = useState('');
  const [visibility, setVisibility] = useState<ReviewVisibility>('public');
  const [hasReview, setHasReview] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const request = useRef(0);

  const load = useCallback(async () => {
    if (!id) {
      setLoading(false);
      return;
    }
    const version = ++request.current;
    setLoading(true);
    setLoadError(null);
    try {
      const { review } = await fetchPlaceActivity(id);
      if (version !== request.current) return;
      setHasReview(!!review);
      setRatings({ ...EMPTY_RATINGS, ...review?.ratings });
      setNotes(review?.notes ?? review?.text ?? '');
      setVisibility(review?.visibility ?? 'public');
    } catch (err) {
      if (version === request.current) setLoadError(accountError(err));
    } finally {
      if (version === request.current) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
    return () => { request.current++; };
  }, [load]);

  const publish = async () => {
    if (!id || saving || deleting || loading || loadError) return;
    if (REVIEW_CATEGORIES.some(({ key }) => ratings[key] < 1 || ratings[key] > 5)) {
      setError('Choose a rating for all four categories.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveReview(id, { placeName: name, ratings, notes, visibility });
      void refreshProfile();
      if (router.canGoBack()) router.back();
      else router.replace({ pathname: '/place/[id]', params: { id, name } });
    } catch (err) {
      setError(accountError(err));
    } finally {
      setSaving(false);
    }
  };

  const disabled = loading || saving || deleting || !!loadError;
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: hasReview ? 'Edit review' : 'Leave a review', headerBackTitle: 'Place' }} />
      {!id ? (
        <View style={s.container}>
          <Text>No place selected.</Text>
          <Link href="/(tabs)/map" style={{ color: c.tint }}>Find a place</Link>
        </View>
      ) : (
        <ScrollView contentContainerStyle={s.container} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={s.heading}>
            <Text style={s.place}>{name}</Text>
            <Text style={s.caption}>Rate each category from 1–5. Higher is better.</Text>
          </View>
          {loading && <Text style={s.caption}>Loading your review...</Text>}
          {loadError && (
            <View style={s.card}>
              <Text accessibilityRole="alert" style={s.error}>{loadError}</Text>
              <AccountButton title="Try again" outline onPress={() => void load()} />
            </View>
          )}
          <View style={[s.card, s.ratingsCard]}>
            {REVIEW_CATEGORIES.map(({ key, label, hint, low, high }, index) => (
              <View key={key} style={[s.ratingSection, index > 0 && s.ratingDivider]}>
                <View style={s.ratingRow}>
                  <Text style={s.ratingLabel}>{label}</Text>
                  <View style={s.stars} accessibilityRole="radiogroup" accessibilityLabel={`${label} rating`} accessibilityHint={hint}>
                    {[1, 2, 3, 4, 5].map((value) => (
                      <Pressable
                        key={value}
                        accessibilityRole="radio"
                        accessibilityLabel={`${value} out of 5 for ${label}`}
                        accessibilityState={{ checked: ratings[key] === value, disabled }}
                        disabled={disabled}
                        onPress={() => { setRatings((current) => ({ ...current, [key]: value })); setError(null); }}
                        style={({ pressed }) => [s.starButton, pressed && { opacity: 0.6 }]}
                      >
                        <Text style={{ fontSize: 28, color: value <= ratings[key] ? c.gold : c.muted }}>{value <= ratings[key] ? '★' : '☆'}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
                <View style={s.scale}>
                  <Text style={s.scaleLabel}>1 · {low}</Text>
                  <Text style={[s.scaleLabel, { textAlign: 'right' }]}>5 · {high}</Text>
                </View>
              </View>
            ))}
          </View>
          <View style={s.notes}>
            <AccountField label="Notes (optional)" value={notes} onChangeText={setNotes} maxLength={2000} multiline textAlignVertical="top" style={{ minHeight: 72, padding: 10, fontSize: 14 }} editable={!disabled} placeholder="Anything else to share?" />
            <Text style={[s.caption, { textAlign: 'right' }]}>{notes.length}/2000</Text>
          </View>
          <View style={s.privacy}>
            <Text style={s.title}>Who can see this?</Text>
            <View style={s.choices} accessibilityRole="radiogroup" accessibilityLabel="Review privacy">
              {VISIBILITY_OPTIONS.map((option) => (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityLabel={option.label}
                  accessibilityState={{ checked: visibility === option.value, disabled }}
                  disabled={disabled}
                  onPress={() => setVisibility(option.value)}
                  style={({ pressed }) => [s.choice, visibility === option.value && { borderColor: c.tint, backgroundColor: c.chip }, (pressed || disabled) && { opacity: 0.6 }]}
                >
                  <Text style={{ color: visibility === option.value ? c.tint : c.text, fontWeight: '600' }}>{option.label}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={s.caption}>{visibility === 'public' ? 'Visible to everyone on SpotFinder.' : 'Visible to you and your friends.'}</Text>
          </View>
          {error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
          <AccountButton title={hasReview ? 'Save changes' : 'Publish review'} busy={saving} disabled={loading || deleting || !!loadError} onPress={() => void publish()} />
          {hasReview && <DeleteReviewButton placeId={id} disabled={loading || saving || !!loadError} onBusyChange={setDeleting} onDeleted={() => {
            if (router.canGoBack()) router.back();
            else router.replace({ pathname: '/place/[id]', params: { id, name } });
          }} />}
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}

const makeStyles = (c: Palette) => StyleSheet.create({
  container: { padding: 16, gap: 10, paddingBottom: 24 },
  heading: { gap: 4, backgroundColor: 'transparent' },
  place: { fontFamily: fonts.serif, fontSize: 24 },
  title: { fontFamily: fonts.serif, fontSize: 16 },
  caption: { color: c.muted, fontSize: 12, lineHeight: 17 },
  card: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: radius.md, padding: 12, gap: 6, ...cardShadow },
  ratingsCard: { gap: 0 },
  ratingSection: { paddingVertical: 5, gap: 2, backgroundColor: 'transparent' },
  ratingDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border },
  ratingRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, backgroundColor: 'transparent' },
  ratingLabel: { flexGrow: 1, flexBasis: 80, fontFamily: fonts.serif, fontSize: 16 },
  stars: { width: 220, maxWidth: '100%', flexDirection: 'row', justifyContent: 'space-between', backgroundColor: 'transparent' },
  starButton: { minWidth: 44, minHeight: 44, flex: 1, alignItems: 'center', justifyContent: 'center' },
  scale: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, backgroundColor: 'transparent' },
  scaleLabel: { flex: 1, color: c.muted, fontSize: 11, lineHeight: 14 },
  notes: { gap: 3, backgroundColor: 'transparent' },
  privacy: { gap: 6, backgroundColor: 'transparent' },
  choices: { flexDirection: 'row', gap: 8, backgroundColor: 'transparent' },
  choice: { flex: 1, minHeight: 44, padding: 8, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, alignItems: 'center', justifyContent: 'center' },
  error: { color: c.danger, fontSize: 14, lineHeight: 21 },
});
