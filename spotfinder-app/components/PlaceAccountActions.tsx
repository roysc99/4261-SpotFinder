import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { AccountButton } from './AccountControls';
import ReviewDetails from './ReviewDetails';
import { Text, View } from './Themed';
import { cardShadow, fonts, radius, useTheme, type Palette } from '@/constants/theme';
import { accountError, useAuth } from '@/contexts/AuthContext';
import { fetchPlaceActivity, fetchPlaceReviews, removeBookmark, saveBookmark, type Review } from '@/lib/accountApi';

type Props = { placeId: string; placeName: string; category: string; address: string };

export default function PlaceAccountActions({ placeId, placeName, category, address }: Props) {
  const { refreshProfile } = useAuth();
  const [saved, setSaved] = useState(false);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [hasReview, setHasReview] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savingBookmark, setSavingBookmark] = useState(false);
  const request = useRef(0);
  const c = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);

  const load = useCallback(async () => {
    const version = ++request.current;
    setLoading(true); setLoadError(null);
    try {
      const [activity, latestReviews] = await Promise.all([fetchPlaceActivity(placeId), fetchPlaceReviews(placeId)]);
      if (version !== request.current) return;
      setSaved(!!activity.bookmark);
      setHasReview(!!activity.review);
      setReviews(latestReviews);
    } catch (err) {
      if (version === request.current) setLoadError(accountError(err));
    } finally {
      if (version === request.current) setLoading(false);
    }
  }, [placeId]);
  useFocusEffect(useCallback(() => {
    void load();
    return () => { request.current++; };
  }, [load]));

  const toggleBookmark = async () => {
    if (savingBookmark) return;
    setSavingBookmark(true); setError(null);
    try {
      if (saved) await removeBookmark(placeId);
      else await saveBookmark({ placeId, placeName, category, address });
      setSaved(!saved);
      void refreshProfile();
    } catch (err) { setError(accountError(err)); }
    finally { setSavingBookmark(false); }
  };

  return <>
    <AccountButton title={saved ? 'Saved · Remove bookmark' : 'Save place'} outline busy={savingBookmark} disabled={loading || !!loadError} onPress={() => void toggleBookmark()} />
    {loadError && <View style={s.card}>
      <Text accessibilityRole="alert" style={s.error}>{loadError}</Text>
      <AccountButton title="Try again" outline onPress={() => void load()} />
    </View>}
    {error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    <AccountButton
      title={hasReview ? 'Edit my review' : 'Leave a review'}
      disabled={loading}
      onPress={() => router.push({ pathname: '/review/[id]', params: { id: placeId, name: placeName } })}
    />
    <View style={s.card}>
      <Text style={s.title}>Community field notes</Text>
      {loading && <Text style={s.caption}>Loading reviews…</Text>}
      {!loading && !loadError && reviews.length === 0 && <Text style={s.caption}>No reviews yet. Yours could be the first.</Text>}
      {reviews.map((review) => <View key={review.userId} style={s.review}>
        <Text style={s.author}>{review.authorName}</Text>
        <ReviewDetails review={review} />
        {review.createdAt && <Text style={s.caption}>{new Date(review.createdAt).toLocaleDateString()}</Text>}
      </View>)}
    </View>
  </>;
}

const makeStyles = (c: Palette) => StyleSheet.create({
  card: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: radius.lg, padding: 18, gap: 12, ...cardShadow },
  title: { fontFamily: fonts.serif, fontSize: 21 },
  caption: { color: c.muted, fontSize: 13, lineHeight: 20 },
  error: { color: c.danger, lineHeight: 21 },
  review: { paddingTop: 16, gap: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border, backgroundColor: 'transparent' },
  author: { fontFamily: fonts.serif, fontSize: 16 },
});
