import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { AccountButton, AccountField } from './AccountControls';
import Stars from './Stars';
import { Text, View } from './Themed';
import { cardShadow, fonts, radius, useTheme, type Palette } from '@/constants/theme';
import { accountError, useAuth } from '@/contexts/AuthContext';
import { fetchPlaceActivity, fetchPlaceReviews, removeBookmark, saveBookmark, saveReview, type Review } from '@/lib/accountApi';

type Props = { placeId: string; placeName: string; category: string; address: string };

export default function PlaceAccountActions({ placeId, placeName, category, address }: Props) {
  const { refreshProfile } = useAuth();
  const [saved, setSaved] = useState(false);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [hasReview, setHasReview] = useState(false);
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [savingReview, setSavingReview] = useState(false);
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
      setRating(activity.review?.rating || 0);
      setText(activity.review?.text || '');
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

  const publish = async () => {
    if (savingReview) return;
    setError(null); setMessage(null);
    if (!rating) return setError('Choose a star rating.');
    if (!text.trim()) return setError('Write a few words about this place.');
    setSavingReview(true);
    try {
      const review = await saveReview(placeId, placeName, rating, text.trim());
      setReviews((current) => [review, ...current.filter((item) => item.userId !== review.userId)].slice(0, 50));
      setHasReview(true);
      setMessage('Your review is saved. Thanks for sharing your spot!');
      void refreshProfile();
    } catch (err) { setError(accountError(err)); }
    finally { setSavingReview(false); }
  };

  return <>
    <AccountButton title={saved ? 'Saved · Remove bookmark' : 'Save place'} outline busy={savingBookmark} disabled={loading || !!loadError} onPress={() => void toggleBookmark()} />
    {loadError && <View style={s.card}>
      <Text accessibilityRole="alert" style={s.error}>{loadError}</Text>
      <AccountButton title="Try again" outline onPress={() => void load()} />
    </View>}
    {error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    <View style={s.card}>
      <Text style={s.title}>{hasReview ? 'Your review' : 'Leave a little field note'}</Text>
      <Text style={s.caption}>How was your time here?</Text>
      <View style={s.starRow} accessibilityRole="radiogroup" accessibilityLabel="Your rating">
        {[1, 2, 3, 4, 5].map((value) => <Pressable
          key={value} accessibilityRole="radio" accessibilityLabel={`${value} ${value === 1 ? 'star' : 'stars'}`}
          accessibilityState={{ checked: rating === value, disabled: loading || savingReview || !!loadError }}
          disabled={loading || savingReview || !!loadError}
          onPress={() => { setRating(value); setMessage(null); }} style={s.starButton}
        ><Text style={{ fontSize: 34, color: value <= rating ? c.gold : c.muted }}>{value <= rating ? '★' : '☆'}</Text></Pressable>)}
      </View>
      <AccountField label="Your field note" value={text} onChangeText={(value) => { setText(value); setMessage(null); }} maxLength={2000} multiline textAlignVertical="top" style={{ minHeight: 110 }} editable={!loading && !savingReview && !loadError} placeholder="The atmosphere, the coffee, the best seat in the house…" />
      <Text style={s.caption}>{text.length}/2000</Text>
      {message && <Text accessibilityLiveRegion="polite" style={{ color: c.forest }}>{message}</Text>}
      <AccountButton title={hasReview ? 'Update my review' : 'Publish review'} busy={savingReview} disabled={loading || !!loadError} onPress={() => void publish()} />
    </View>
    <View style={s.card}>
      <Text style={s.title}>Community field notes</Text>
      {loading && <Text style={s.caption}>Loading reviews…</Text>}
      {!loading && !loadError && reviews.length === 0 && <Text style={s.caption}>No reviews yet. Yours could be the first.</Text>}
      {reviews.map((review) => <View key={review.userId} style={s.review}>
        <Text style={s.author}>{review.authorName}</Text>
        <Stars rating={review.rating} />
        <Text style={s.reviewText}>{review.text}</Text>
        {review.createdAt && <Text style={s.caption}>{new Date(review.createdAt).toLocaleDateString()}</Text>}
      </View>)}
    </View>
  </>;
}

const makeStyles = (c: Palette) => StyleSheet.create({
  card: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: radius.lg, padding: 18, gap: 12, ...cardShadow },
  title: { fontFamily: fonts.serif, fontSize: 21 },
  caption: { color: c.muted, fontSize: 13, lineHeight: 20 },
  starRow: { flexDirection: 'row', flexWrap: 'wrap', backgroundColor: 'transparent' },
  starButton: { minWidth: 44, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  error: { color: c.danger, lineHeight: 21 },
  review: { paddingTop: 16, gap: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border, backgroundColor: 'transparent' },
  author: { fontFamily: fonts.serif, fontSize: 16 },
  reviewText: { fontFamily: fonts.serifRegular, fontSize: 15, lineHeight: 22 },
});
