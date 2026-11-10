import { Link, Stack } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet } from 'react-native';
import ReviewDetails from '@/components/ReviewDetails';
import ReviewInteractions from '@/components/ReviewInteractions';
import DeleteReviewButton from '@/components/DeleteReviewButton';
import { Text, View } from '@/components/Themed';
import { cardShadow, fonts, radius, useTheme, type Palette } from '@/constants/theme';
import { useAccountList } from '@/hooks/useAccountList';
import { fetchMyReviews } from '@/lib/accountApi';

export default function ReviewsScreen() {
  const c = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);
  const { items, setItems, loading, error, refresh } = useAccountList(fetchMyReviews);
  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={100}>
    <Stack.Screen options={{ title: 'My Reviews' }} />
    <FlatList
      data={items} keyExtractor={(item) => item.id} contentContainerStyle={s.list}
      showsVerticalScrollIndicator={false} refreshing={loading} onRefresh={() => void refresh()}
      ListHeaderComponent={error ? <Pressable accessibilityRole="button" onPress={() => void refresh()}><Text accessibilityRole="alert" style={{ color: c.danger }}>{error} Tap to retry.</Text></Pressable> : undefined}
      keyboardShouldPersistTaps="handled"
      renderItem={({ item }) => <View style={s.card}>
        <Link href={{ pathname: '/place/[id]', params: { id: item.placeId, name: item.placeName } }} asChild>
        <Pressable accessibilityRole="button" style={s.reviewLink}>
          <View style={s.cardHeader}>
            <Text style={s.place}>{item.placeName}</Text>
            <Text style={s.date}>{item.createdAt ? new Date(item.createdAt).toLocaleDateString() : ''}</Text>
          </View>
          <ReviewDetails review={item} />
        </Pressable>
        </Link>
        <ReviewInteractions placeId={item.placeId} reviewerId={item.userId} initialSocial={item.social} />
        <DeleteReviewButton placeId={item.placeId} disabled={loading} onDeleted={() => setItems((current) => current.filter((review) => review.id !== item.id))} />
      </View>}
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
