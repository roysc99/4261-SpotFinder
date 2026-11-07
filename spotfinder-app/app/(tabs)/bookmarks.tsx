import { Link } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, Pressable, StyleSheet } from 'react-native';
import { Text, View } from '@/components/Themed';
import { cardShadow, fonts, radius, useTheme, type Palette } from '@/constants/theme';
import { useAccountList } from '@/hooks/useAccountList';
import { fetchBookmarks } from '@/lib/accountApi';

export default function BookmarksScreen() {
  const c = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);
  const { items, loading, error, refresh } = useAccountList(fetchBookmarks);
  return <FlatList
    data={items} keyExtractor={(item) => item.id} contentContainerStyle={s.list}
    showsVerticalScrollIndicator={false} refreshing={loading} onRefresh={() => void refresh()}
    ListHeaderComponent={error ? <Pressable accessibilityRole="button" onPress={() => void refresh()}><Text accessibilityRole="alert" style={{ color: c.danger }}>{error} Tap to retry.</Text></Pressable> : <Text style={s.caption}>Good spots, kept close.</Text>}
    renderItem={({ item }) => <Link href={{ pathname: '/place/[id]', params: { id: item.placeId, name: item.placeName, category: item.category, address: item.address } }} asChild>
      <Pressable accessibilityRole="button" style={s.card}>
        <Text style={s.category}>{item.category.replace(/_/g, ' ') || 'a favorite spot'}</Text>
        <Text style={s.name}>{item.placeName}</Text>
        {!!item.address && <Text style={s.caption}>{item.address}</Text>}
        <Text style={s.link}>Visit this spot →</Text>
      </Pressable>
    </Link>}
    ListEmptyComponent={!loading && !error ? <View style={s.empty}>
      <Text style={s.emptyTitle}>Keep a few favorites.</Text>
      <Text style={s.caption}>Tap “Save place” on a place to find it here later.</Text>
      <Link href="/(tabs)/map" style={s.link}>Explore the map →</Link>
    </View> : undefined}
  />;
}

const makeStyles = (c: Palette) => StyleSheet.create({
  list: { padding: 20, gap: 18, paddingBottom: 40 },
  card: { backgroundColor: c.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, padding: 20, gap: 10, ...cardShadow },
  category: { fontFamily: fonts.hand, fontSize: 22, color: c.forest },
  name: { fontFamily: fonts.serif, fontSize: 22 },
  caption: { fontSize: 14, lineHeight: 21, color: c.muted },
  link: { color: c.tint, fontFamily: fonts.serif, fontSize: 16, paddingVertical: 8 },
  empty: { marginTop: 40, alignItems: 'center', gap: 14, backgroundColor: 'transparent' },
  emptyTitle: { fontFamily: fonts.serifItalic, fontSize: 22 },
});
