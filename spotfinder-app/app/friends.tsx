import { Stack } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, StyleSheet } from 'react-native';

import Avatar from '@/components/Avatar';
import { Text, View } from '@/components/Themed';
import { fonts, radius, useTheme, type Palette } from '@/constants/theme';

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
  const c = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);

  return (
    <>
      <Stack.Screen options={{ title: 'Friends' }} />
      <FlatList
        data={FRIENDS}
        keyExtractor={(item) => item.id}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <View style={s.row}>
            <Avatar name={item.name} size={44} />
            <View style={s.info}>
              <Text style={s.name}>{item.name}</Text>
              <Text style={s.username}>{item.username}</Text>
            </View>
            <View style={s.chip}>
              <Text style={s.chipText}>{item.reviews} reviews</Text>
            </View>
          </View>
        )}
        ListEmptyComponent={<Text style={s.empty}>No friends added yet.</Text>}
      />
    </>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    list: {
      padding: 20,
      gap: 10,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: radius.md,
      paddingVertical: 12,
      paddingHorizontal: 14,
    },
    info: {
      flex: 1,
      marginLeft: 12,
      backgroundColor: 'transparent',
    },
    name: {
      fontFamily: fonts.serif,
      fontSize: 17,
    },
    username: {
      fontSize: 13,
      color: c.muted,
      marginTop: 1,
    },
    chip: {
      backgroundColor: c.chip,
      borderRadius: 999,
      paddingVertical: 4,
      paddingHorizontal: 10,
    },
    chipText: {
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
