import { Link, Stack } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet } from 'react-native';
import ReviewDetails from '@/components/ReviewDetails';
import ReviewInteractions from '@/components/ReviewInteractions';
import DeleteReviewButton from '@/components/DeleteReviewButton';
import PhotoActivityCard from '@/components/PhotoActivityCard';
import { AccountButton } from '@/components/AccountControls';
import { Text, View } from '@/components/Themed';
import { cardShadow, fonts, radius, useTheme, type Palette } from '@/constants/theme';
import { useAccountList } from '@/hooks/useAccountList';
import { useUploadedPhotos } from '@/hooks/useUploadedPhotos';
import { fetchMyReviews, type Review } from '@/lib/accountApi';
import type { UploadedPhoto } from '@/lib/photosApi';

type ActivityItem =
  | { kind: 'review'; key: string; createdAt: string | null; review: Review }
  | { kind: 'photo'; key: string; createdAt: string | null; photo: UploadedPhoto };

export default function ReviewsScreen() {
  const c = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);
  const { items: reviews, setItems: setReviews, loading: loadingReviews, error: reviewError, refresh: refreshReviews } = useAccountList(fetchMyReviews);
  const { photos, loading: loadingPhotos, loadingMore, error: photoError, hasMore, refresh: refreshPhotos, loadMore, remove } = useUploadedPhotos();
  const loading = loadingReviews || loadingPhotos;
  const error = [...new Set([reviewError, photoError].filter(Boolean))].join(' ');
  const refresh = () => Promise.all([refreshReviews(), refreshPhotos()]);
  const items = useMemo<ActivityItem[]>(() => [
    ...reviews.map((review) => ({ kind: 'review' as const, key: `review:${review.id}`, createdAt: review.createdAt, review })),
    ...photos.map((photo) => ({ kind: 'photo' as const, key: `photo:${photo.id}`, createdAt: photo.createdAt, photo })),
  ].sort((a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime()), [reviews, photos]);
  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={100}>
    <Stack.Screen options={{ title: 'My Reviews' }} />
    <FlatList
      data={items} keyExtractor={(item) => item.key} contentContainerStyle={s.list}
      showsVerticalScrollIndicator={false} refreshing={loading} onRefresh={() => void refresh()}
      ListHeaderComponent={error ? <Pressable accessibilityRole="button" onPress={() => void refresh()}><Text accessibilityRole="alert" style={{ color: c.danger }}>{error} Tap to retry.</Text></Pressable> : undefined}
      keyboardShouldPersistTaps="handled"
      renderItem={({ item }) => {
        if (item.kind === 'photo') return <PhotoActivityCard photo={item.photo} disabled={loadingPhotos} onDelete={remove} />;
        const review = item.review;
        return <View style={s.card}>
          <Link href={{ pathname: '/place/[id]', params: { id: review.placeId, name: review.placeName } }} asChild>
            <Pressable accessibilityRole="button" style={s.reviewLink}>
              <View style={s.cardHeader}>
                <Text style={s.place}>{review.placeName}</Text>
                <Text style={s.date}>{review.createdAt ? new Date(review.createdAt).toLocaleDateString() : ''}</Text>
              </View>
              <ReviewDetails review={review} />
            </Pressable>
          </Link>
          <ReviewInteractions placeId={review.placeId} reviewerId={review.userId} initialSocial={review.social} />
          <DeleteReviewButton placeId={review.placeId} disabled={loadingReviews} onDeleted={() => setReviews((current) => current.filter((value) => value.id !== review.id))} />
        </View>;
      }}
      ListFooterComponent={hasMore ? <AccountButton title="Load more" outline busy={loadingMore} disabled={loading} onPress={() => void loadMore()} /> : undefined}
      ListEmptyComponent={!loading && !error ? <View style={s.empty}>
        <Text style={s.emptyTitle}>Your story starts with a spot.</Text>
        <Text style={s.caption}>Open a place from the map to write your first review.</Text>
        <Link href="/(tabs)/map" style={s.link}>Find a place →</Link>
      </View> : undefined}
    />
  </KeyboardAvoidingView>;
}

const makeStyles = (c: Palette) => StyleSheet.create({
  list: { padding: 20, gap: 14, paddingBottom: 40 },
  card: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderLeftWidth: 4, borderLeftColor: c.tint, borderRadius: radius.md, padding: 16, gap: 8, ...cardShadow },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', backgroundColor: 'transparent' },
  reviewLink: { gap: 8 },
  place: { fontFamily: fonts.serif, fontSize: 18, flexShrink: 1 },
  date: { fontSize: 12, color: c.muted, marginLeft: 8 },
  caption: { color: c.muted, fontSize: 14, lineHeight: 21 },
  empty: { marginTop: 40, gap: 14, alignItems: 'center', backgroundColor: 'transparent' },
  emptyTitle: { fontFamily: fonts.serifItalic, fontSize: 22, textAlign: 'center' },
  link: { color: c.tint, fontSize: 16, fontFamily: fonts.serif, padding: 8 },
});
