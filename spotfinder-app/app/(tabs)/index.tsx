import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput } from 'react-native';

import { Text, View, useThemeColor } from '@/components/Themed';

type Visibility = 'public' | 'friends';

type Row = {
  id: string;
  name: string;
  location: string;
  visibility: Visibility;
};

const DATA: Row[] = [
  { id: '1', name: 'Sunset Point', location: 'Atlanta, GA', visibility: 'public' },
  { id: '2', name: 'Piedmont Park Meetup', location: 'Atlanta, GA', visibility: 'public' },
  { id: '3', name: 'Alex\'s Rooftop', location: 'Decatur, GA', visibility: 'friends' },
  { id: '4', name: 'Coffee Spot', location: 'Midtown', visibility: 'public' },
  { id: '5', name: 'Game Night', location: 'Marietta, GA', visibility: 'friends' },
  { id: '6', name: 'Beltline Walk', location: 'Old Fourth Ward', visibility: 'friends' },
];

const TABS: { key: Visibility; label: string }[] = [
  { key: 'public', label: 'Public' },
  { key: 'friends', label: 'Friends' },
];

export default function HomeScreen() {
  const [tab, setTab] = useState<Visibility>('public');
  const [query, setQuery] = useState('');

  const textColor = useThemeColor({}, 'text');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DATA.filter((row) => row.visibility === tab).filter(
      (row) =>
        q === '' ||
        row.name.toLowerCase().includes(q) ||
        row.location.toLowerCase().includes(q)
    );
  }, [tab, query]);

  return (
    <View style={styles.container}>
      <View style={styles.tabs}>
        {TABS.map((t) => {
          const active = t.key === tab;
          return (
            <Pressable
              key={t.key}
              onPress={() => setTab(t.key)}
              style={[styles.tab, active && styles.tabActive]}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <TextInput
        style={[styles.search, { color: textColor }]}
        placeholder={`Search ${tab}...`}
        placeholderTextColor="#999"
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        autoCapitalize="none"
        clearButtonMode="while-editing"
        returnKeyType="search"
      />

      <View style={[styles.row, styles.headerRow]}>
        <Text style={[styles.cell, styles.headerText]}>Name</Text>
        <Text style={[styles.cell, styles.headerText]}>Location</Text>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Text style={styles.cell}>{item.name}</Text>
            <Text style={styles.cell}>{item.location}</Text>
          </View>
        )}
        ListEmptyComponent={
          <Text style={styles.empty}>No {tab} results found.</Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 16,
    paddingHorizontal: 16,
  },
  tabs: {
    flexDirection: 'row',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#888',
    overflow: 'hidden',
    marginBottom: 12,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
  },
  tabActive: {
    backgroundColor: '#2f95dc',
  },
  tabText: {
    fontSize: 15,
    fontWeight: '600',
  },
  tabTextActive: {
    color: '#fff',
  },
  search: {
    height: 42,
    borderWidth: 1,
    borderColor: '#888',
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  row: {
    flexDirection: 'row',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#888',
  },
  headerRow: {
    borderBottomWidth: 2,
  },
  headerText: {
    fontWeight: 'bold',
  },
  cell: {
    flex: 1,
  },
  empty: {
    textAlign: 'center',
    marginTop: 32,
    opacity: 0.6,
  },
});
