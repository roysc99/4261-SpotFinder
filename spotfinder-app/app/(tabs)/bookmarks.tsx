import { useMemo } from 'react';
import { FlatList, Image, StyleSheet } from 'react-native';

import Stars from '@/components/Stars';
import { Text, View } from '@/components/Themed';
import { cardShadow, fonts, radius, useTheme, type Palette } from '@/constants/theme';

type BookmarkedPlace = {
  id: string;
  name: string;
  imageUrl: string;
  description: string;
  rating: number; // 0-5, halves allowed
  tags: string[];
};

const PLACES: BookmarkedPlace[] = [
  {
    id: '1',
    name: 'Piedmont Park',
    imageUrl: 'https://picsum.photos/seed/piedmont/400/300',
    description: 'Big green space in Midtown with skyline views, trails, and weekend events.',
    rating: 4.5,
    tags: ['Outdoors', 'Dog friendly', 'Free'],
  },
  {
    id: '2',
    name: 'Coffee Spot',
    imageUrl: 'https://picsum.photos/seed/coffee/400/300',
    description: 'Quiet cafe with strong wifi and great cold brew. Good for working.',
    rating: 4,
    tags: ['Coffee', 'Wifi'],
  },
  {
    id: '3',
    name: 'Beltline Walk',
    imageUrl: 'https://picsum.photos/seed/beltline/400/300',
    description: 'Paved loop trail connecting neighborhoods, with murals and food stops.',
    rating: 5,
    tags: ['Walking', 'Art', 'Food'],
  },
];

function PlaceCard({ place, s }: { place: BookmarkedPlace; s: ReturnType<typeof makeStyles> }) {
  return (
    <View style={s.card}>
      <Image source={{ uri: place.imageUrl }} style={s.image} />
      <View style={s.cardBody}>
        <Text style={s.name}>{place.name}</Text>
        <Stars rating={place.rating} showNumber />
        <Text style={s.description} numberOfLines={3}>
          {place.description}
        </Text>
        <View style={s.tagRow}>
          {place.tags.map((tag) => (
            <View key={tag} style={s.tag}>
              <Text style={s.tagText}>{tag}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

export default function BookmarksScreen() {
  const c = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);

  return (
    <FlatList
      data={PLACES}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <PlaceCard place={item} s={s} />}
      contentContainerStyle={s.list}
      showsVerticalScrollIndicator={false}
      ListEmptyComponent={<Text style={s.empty}>No bookmarks yet.</Text>}
    />
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    list: {
      padding: 20,
      gap: 18,
    },
    card: {
      backgroundColor: c.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: c.border,
      overflow: 'hidden',
      ...cardShadow,
    },
    image: {
      width: '100%',
      height: 160,
      backgroundColor: c.chip,
    },
    cardBody: {
      padding: 16,
      gap: 8,
      backgroundColor: 'transparent',
    },
    name: {
      fontFamily: fonts.serif,
      fontSize: 20,
    },
    description: {
      fontSize: 14,
      lineHeight: 20,
      color: c.muted,
    },
    tagRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginTop: 4,
      backgroundColor: 'transparent',
    },
    tag: {
      backgroundColor: c.chip,
      borderRadius: 999,
      paddingVertical: 4,
      paddingHorizontal: 10,
    },
    tagText: {
      fontSize: 12,
      fontWeight: '600',
      color: c.forest,
    },
    empty: {
      textAlign: 'center',
      marginTop: 40,
      fontFamily: fonts.serifItalic,
      color: c.muted,
    },
  });
