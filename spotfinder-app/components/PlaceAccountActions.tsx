import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Switch } from 'react-native';
import { AccountButton } from './AccountControls';
import Stars from './Stars';
import { Text, View } from './Themed';
import { REVIEW_CATEGORIES } from '@/constants/reviews';
import { cardShadow, fonts, radius, useTheme, type Palette } from '@/constants/theme';
import { accountError, useAuth } from '@/contexts/AuthContext';
import { fetchPlaceActivity, fetchPlaceReviews, removeBookmark, saveBookmark, type Review, type ReviewVisibility } from '@/lib/accountApi';

type Props = { placeId: string; placeName: string; category: string; address: string; children?: ReactNode; initialReviewVisibility?: ReviewVisibility };

const average = (values: number[]) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

export default function PlaceAccountActions({ placeId, placeName, category, address, children, initialReviewVisibility = 'public' }: Props) {
  const { refreshProfile } = useAuth();
  const [saved, setSaved] = useState(false);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewVisibility, setReviewVisibility] = useState<ReviewVisibility>(initialReviewVisibility);
  const [visibleReviewCount, setVisibleReviewCount] = useState(2);
  const [hasReview, setHasReview] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savingBookmark, setSavingBookmark] = useState(false);
  const request = useRef(0);
  const c = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);
  const filteredReviews = useMemo(() => reviews.filter((review) => reviewVisibility === 'public'
    ? (review.visibility ?? 'public') === 'public'
    : review.isFriend === true), [reviews, reviewVisibility]);
  const ratings = useMemo(() => ({
    overall: average(filteredReviews.map(({ ratings, rating }) => ratings
      ? average(REVIEW_CATEGORIES.map(({ key }) => ratings[key]))
      : rating ?? null).filter((value): value is number => value !== null)),
    categories: REVIEW_CATEGORIES.map(({ key, label }) => ({
      key, label, value: average(filteredReviews.flatMap((review) => review.ratings ? [review.ratings[key]] : [])),
    })),
  }), [filteredReviews]);
  const writtenReviews = filteredReviews.filter((review) => (review.notes ?? review.text ?? '').trim());
  const hasMoreReviews = visibleReviewCount < writtenReviews.length;

  const load = useCallback(async () => {
    const version = ++request.current;
    setLoading(true); setLoadError(null);
    try {
      const [activity, latestReviews] = await Promise.all([fetchPlaceActivity(placeId), fetchPlaceReviews(placeId, reviewVisibility)]);
      if (version !== request.current) return;
      setSaved(!!activity.bookmark);
      setHasReview(!!activity.review);
      setReviews(latestReviews);
    } catch (err) {
      if (version === request.current) setLoadError(accountError(err));
    } finally {
      if (version === request.current) setLoading(false);
    }
  }, [placeId, reviewVisibility]);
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
    <View style={s.card}>
      <View style={s.ratingsHeading}>
        <Text style={s.title}>Ratings</Text>
        <View style={s.visibilityToggle}>
          <Text style={[s.filterText, reviewVisibility === 'public' && { color: c.tint }]}>Public</Text>
          <Switch
            accessibilityLabel="Show ratings and reviews from friends"
            value={reviewVisibility === 'friends'}
            onValueChange={(friendsOnly) => { setReviewVisibility(friendsOnly ? 'friends' : 'public'); setVisibleReviewCount(2); }}
            trackColor={{ false: c.border, true: c.tint }}
            ios_backgroundColor={c.border}
          />
          <Text style={[s.filterText, reviewVisibility === 'friends' && { color: c.tint }]}>Friends only</Text>
        </View>
      </View>
      {loading && <Text style={s.caption}>Loading reviews…</Text>}
      {loadError && <>
        <Text accessibilityRole="alert" style={s.error}>{loadError}</Text>
        <AccountButton title="Try again" outline onPress={() => void load()} />
      </>}
      {!loading && !loadError && <>
        <View style={s.overall}>
          <Text style={s.author}>Overall ({filteredReviews.length})</Text>
          {ratings.overall !== null ? <Stars rating={ratings.overall} size={20} showNumber /> : <Text style={s.caption}>No ratings yet</Text>}
        </View>
        <View style={s.categories}>
          {ratings.categories.map(({ key, label, value }) => <View key={key} style={s.category}>
            <Text style={s.caption}>{label}</Text>
            {value !== null ? <Stars rating={value} size={14} showNumber /> : <Text style={s.caption}>No ratings yet</Text>}
          </View>)}
        </View>
        <View style={s.notes}>
          <Text style={s.title}>Reviews</Text>
          {writtenReviews.length === 0 && <Text style={s.caption}>{filteredReviews.length
            ? 'No written reviews yet.'
            : reviewVisibility === 'friends' ? 'No reviews from friends yet.' : 'No public reviews yet. Yours could be the first.'}</Text>}
          {writtenReviews.slice(0, visibleReviewCount).map((review) => <View key={review.userId} style={s.review}>
            <View style={s.reviewHeading}>
              <Text style={s.author}>{review.authorName}</Text>
              {review.createdAt && <Text style={s.caption}>{new Date(review.createdAt).toLocaleDateString()}</Text>}
            </View>
            {review.visibility === 'friends' && <Text style={s.caption}>Friends only</Text>}
            <Text style={s.noteText}>{review.notes ?? review.text}</Text>
          </View>)}
          {writtenReviews.length > 2 && <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: visibleReviewCount > 2 }}
            onPress={() => setVisibleReviewCount((count) => hasMoreReviews ? Math.min(count + 5, writtenReviews.length) : 2)}
            style={({ pressed }) => [s.expandButton, pressed && { opacity: 0.6 }]}
          >
            <Text style={s.expandText}>{hasMoreReviews ? 'Show more reviews ▾' : 'Show fewer reviews ▴'}</Text>
          </Pressable>}
        </View>
      </>}
    </View>
    <AccountButton
      title={hasReview ? 'Edit my review' : 'Leave a review'}
      disabled={loading}
      onPress={() => router.push({ pathname: '/review/[id]', params: { id: placeId, name: placeName } })}
    />
    <View style={s.actions}>
      {children}
      <AccountButton title={saved ? 'Saved · Remove bookmark' : 'Save place'} outline busy={savingBookmark} disabled={loading || !!loadError} onPress={() => void toggleBookmark()} />
      {error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    </View>
  </>;
}

const makeStyles = (c: Palette) => StyleSheet.create({
  card: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: radius.md, padding: 12, gap: 10, ...cardShadow },
  title: { fontFamily: fonts.serif, fontSize: 18 },
  ratingsHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, backgroundColor: 'transparent' },
  visibilityToggle: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'transparent' },
  filterText: { color: c.muted, fontSize: 12, fontWeight: '600' },
  caption: { color: c.muted, fontSize: 12, lineHeight: 17 },
  error: { color: c.danger, lineHeight: 21 },
  overall: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6, backgroundColor: 'transparent' },
  categories: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, backgroundColor: 'transparent' },
  category: { flexBasis: '45%', flexGrow: 1, minWidth: 110, gap: 2, backgroundColor: 'transparent' },
  notes: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border, paddingTop: 10, gap: 8, backgroundColor: 'transparent' },
  review: { paddingTop: 8, gap: 4, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border, backgroundColor: 'transparent' },
  reviewHeading: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 4, backgroundColor: 'transparent' },
  author: { fontFamily: fonts.serif, fontSize: 15 },
  noteText: { fontFamily: fonts.serifRegular, fontSize: 14, lineHeight: 20 },
  expandButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  expandText: { color: c.tint, fontSize: 13, fontWeight: '600' },
  actions: { gap: 8, backgroundColor: 'transparent' },
});
