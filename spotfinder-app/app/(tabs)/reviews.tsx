import { Stack } from 'expo-router';
import { FlatList, StyleSheet } from 'react-native';

import { Text, View } from '@/components/Themed';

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
  return (
    <>
      <Stack.Screen options={{ title: 'My Reviews' }} />
      <FlatList
        data={REVIEWS}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.place}>{item.placeName}</Text>
              <Text style={styles.date}>{item.date}</Text>
            </View>
            <Text style={styles.stars}>
              {'★'.repeat(item.rating)}
              {'☆'.repeat(5 - item.rating)}
            </Text>
            <Text style={styles.body}>{item.text}</Text>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>You haven't published any reviews yet.</Text>}
      />
    </>
  );
}

const styles = StyleSheet.create({
  list: {
    padding: 16,
    gap: 12,
  },
  card: {
    borderWidth: 1,
    borderColor: 'rgba(136,136,136,0.4)',
    borderRadius: 14,
    padding: 14,
    gap: 6,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  place: {
    fontSize: 17,
    fontWeight: 'bold',
    flexShrink: 1,
  },
  date: {
    fontSize: 12,
    opacity: 0.6,
  },
  stars: {
    fontSize: 16,
    color: '#f5a623',
  },
  body: {
    fontSize: 14,
    opacity: 0.85,
  },
  empty: {
    textAlign: 'center',
    marginTop: 40,
    opacity: 0.6,
  },
});
