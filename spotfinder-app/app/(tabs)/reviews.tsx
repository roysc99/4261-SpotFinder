import { Stack } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, StyleSheet } from 'react-native';

import Stars from '@/components/Stars';
import { Text, View } from '@/components/Themed';
import { cardShadow, fonts, radius, useTheme, type Palette } from '@/constants/theme';

type Review = {
  id: string;
  placeName: string;
  rating: number; // 1-5
  text: string;
  date: string;
};

const REVIEWS: Review[] = [
  {
    id: '1',
    placeName: 'Piedmont Park',
    rating: 5,
    text: 'Great skyline views and plenty of room to spread out. Went on a weekday and it was calm.',
    date: 'Oct 12, 2026',
  },
  {
    id: '2',
    placeName: 'Coffee Spot',
    rating: 4,
    text: 'Solid cold brew and reliable wifi. Gets crowded after 10am.',
    date: 'Oct 3, 2026',
  },
  {
    id: '3',
    placeName: 'Beltline Walk',
    rating: 5,
    text: 'Loved the murals and the food stops along the way.',
    date: 'Sep 21, 2026',
  },
];

export default function ReviewsScreen() {
  const c = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);

  return (
    <>
      <Stack.Screen options={{ title: 'My Reviews' }} />
      <FlatList
        data={REVIEWS}
        keyExtractor={(item) => item.id}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <View style={s.card}>
            <View style={s.cardHeader}>
              <Text style={s.place}>{item.placeName}</Text>
              <Text style={s.date}>{item.date}</Text>
            </View>
            <Stars rating={item.rating} />
            <Text style={s.body}>{item.text}</Text>
          </View>
        )}
        ListEmptyComponent={<Text style={s.empty}>You haven't published any reviews yet.</Text>}
      />
    </>
  );
}

// Styled like a margin note: a burgundy rule down the left edge of a paper card.
const makeStyles = (c: Palette) =>
  StyleSheet.create({
    list: {
      padding: 20,
      gap: 14,
    },
    card: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderLeftWidth: 4,
      borderLeftColor: c.tint,
      borderRadius: radius.md,
      padding: 16,
      gap: 8,
      ...cardShadow,
    },
    cardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      backgroundColor: 'transparent',
    },
    place: {
      fontFamily: fonts.serif,
      fontSize: 18,
      flexShrink: 1,
    },
    date: {
      fontSize: 12,
      color: c.muted,
      marginLeft: 8,
    },
    body: {
      fontFamily: fonts.serifRegular,
      fontSize: 15,
      lineHeight: 22,
    },
    empty: {
      textAlign: 'center',
      marginTop: 40,
      fontFamily: fonts.serifItalic,
      color: c.muted,
    },
  });
