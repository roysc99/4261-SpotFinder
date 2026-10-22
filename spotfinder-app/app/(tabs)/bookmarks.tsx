import { FlatList, Image, StyleSheet } from 'react-native';

import { Text, View } from '@/components/Themed';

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

function Stars({ rating }: { rating: number }) {
  const full = Math.floor(rating);
  const half = rating - full >= 0.5;
  const empty = 5 - full - (half ? 1 : 0);
  return (
    <Text style={styles.stars}>
      {'★'.repeat(full)}
      {half ? '⯨' : ''}
      {'☆'.repeat(empty)}
      <Text style={styles.ratingNumber}>{`  ${rating.toFixed(1)}`}</Text>
    </Text>
  );
}

function PlaceCard({ place }: { place: BookmarkedPlace }) {
  return (
    <View style={styles.card}>
      <Image source={{ uri: place.imageUrl }} style={styles.image} />
      <View style={styles.cardBody}>
        <Text style={styles.name}>{place.name}</Text>
        <Stars rating={place.rating} />
        <Text style={styles.description} numberOfLines={3}>
          {place.description}
        </Text>
        <View style={styles.tagRow}>
          {place.tags.map((tag) => (
            <View key={tag} style={styles.tag}>
              <Text style={styles.tagText}>{tag}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

export default function BookmarksScreen() {
  return (
    <FlatList
      data={PLACES}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <PlaceCard place={item} />}
      contentContainerStyle={styles.list}
      ListEmptyComponent={<Text style={styles.empty}>No bookmarks yet.</Text>}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    padding: 16,
    gap: 16,
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(136,136,136,0.4)',
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: 160,
    backgroundColor: '#ccc',
  },
  cardBody: {
    padding: 12,
    gap: 6,
  },
  name: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  stars: {
    fontSize: 16,
    color: '#f5a623',
  },
  ratingNumber: {
    fontSize: 14,
    color: '#888',
  },
  description: {
    fontSize: 14,
    opacity: 0.8,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  tag: {
    backgroundColor: 'rgba(47,149,220,0.18)',
    borderRadius: 12,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  tagText: {
    fontSize: 12,
    fontWeight: '600',
  },
  empty: {
    textAlign: 'center',
    marginTop: 40,
    opacity: 0.6,
  },
});
