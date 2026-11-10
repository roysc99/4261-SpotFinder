import { useMemo, useState } from 'react';
import { FlatList, StyleSheet } from 'react-native';

import SearchField from '@/components/SearchField';
import Segmented from '@/components/Segmented';
import TopRatedCafes from '@/components/TopRatedCafes';
import { Text, View } from '@/components/Themed';
import { cardShadow, fonts, radius, useTheme, type Palette } from '@/constants/theme';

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

  const c = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);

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
    <View style={s.container}>
      <Segmented options={TABS} value={tab} onChange={setTab} fullWidth />
      {tab === 'public' ? <TopRatedCafes /> : <>
      <SearchField placeholder={`Search ${tab}...`} value={query} onChangeText={setQuery} />

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <View style={s.card}>
            <View style={s.cardText}>
              <Text style={s.name}>{item.name}</Text>
              <Text style={s.location}>{item.location}</Text>
            </View>
            <View style={s.chip}>
              <Text style={s.chipText}>{item.visibility === 'public' ? 'Public' : 'Friends'}</Text>
            </View>
          </View>
        )}
        ListEmptyComponent={<Text style={s.empty}>No {tab} results found.</Text>}
      />
      </>}
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    container: {
      flex: 1,
      paddingTop: 8,
      paddingHorizontal: 20,
    },
    list: {
      gap: 12,
      paddingBottom: 24,
    },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: radius.md,
      paddingVertical: 14,
      paddingHorizontal: 16,
      ...cardShadow,
    },
    cardText: {
      flex: 1,
      backgroundColor: 'transparent',
      gap: 2,
    },
    name: {
      fontFamily: fonts.serif,
      fontSize: 18,
    },
    location: {
      fontSize: 13,
      color: c.muted,
    },
    chip: {
      backgroundColor: c.chip,
      borderRadius: 999,
      paddingVertical: 4,
      paddingHorizontal: 10,
      marginLeft: 12,
    },
    chipText: {
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.4,
      textTransform: 'uppercase',
      color: c.forest,
    },
    empty: {
      textAlign: 'center',
      marginTop: 40,
      fontFamily: fonts.serifItalic,
      color: c.muted,
    },
  });
