import { Stack } from 'expo-router';
import { FlatList, StyleSheet } from 'react-native';
import { Text, View } from '@/components/Themed';
import Avatar from '@/components/Avatar';

type Friend = {
  id: string;
  name: string;
  username: string;
  reviews: number;
};

// Replace with the signed-in user's real friends list
const FRIENDS: Friend[] = [
  { id: '1', name: 'Alex Rivera', username: '@alexr', reviews: 24 },
  { id: '2', name: 'Priya Patel', username: '@priyap', reviews: 9 },
  { id: '3', name: 'Marcus Lee', username: '@marcusl', reviews: 31 },
  { id: '4', name: 'Sam Johnson', username: '@samj', reviews: 4 },
];

export default function FriendsScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Friends' }} />
      <FlatList
        data={FRIENDS}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Avatar name={item.name} size={44} />
            <View style={styles.info}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.username}>{item.username}</Text>
            </View>
            <Text style={styles.reviews}>{item.reviews} reviews</Text>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No friends added yet.</Text>}
      />
    </>
  );
}

const styles = StyleSheet.create({
  list: {
    padding: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(136,136,136,0.4)',
  },
  info: {
    flex: 1,
    marginLeft: 12,
  },
  name: {
    fontSize: 16,
    fontWeight: '600',
  },
  username: {
    fontSize: 13,
    opacity: 0.6,
  },
  reviews: {
    fontSize: 13,
    opacity: 0.6,
  },
  empty: {
    textAlign: 'center',
    marginTop: 40,
    opacity: 0.6,
  },
});
