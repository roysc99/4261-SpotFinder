import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import { Text, View, useThemeColor } from '@/components/Themed';

type Visibility = 'public' | 'friends';

type Place = {
  id: string;
  name: string;
  location: string;
  visibility: Visibility;
  latitude: number;
  longitude: number;
};

// Replace with your real data (state, API call, Supabase, etc.)
const DATA: Place[] = [
  { id: '1', name: 'Sunset Point', location: 'Atlanta, GA', visibility: 'public', latitude: 33.749, longitude: -84.388 },
  { id: '2', name: 'Piedmont Park Meetup', location: 'Atlanta, GA', visibility: 'public', latitude: 33.7851, longitude: -84.3738 },
  { id: '3', name: "Alex's Rooftop", location: 'Decatur, GA', visibility: 'friends', latitude: 33.7748, longitude: -84.2963 },
  { id: '4', name: 'Coffee Spot', location: 'Midtown', visibility: 'public', latitude: 33.7838, longitude: -84.383 },
  { id: '5', name: 'Game Night', location: 'Marietta, GA', visibility: 'friends', latitude: 33.9526, longitude: -84.5499 },
  { id: '6', name: 'Beltline Walk', location: 'Old Fourth Ward', visibility: 'friends', latitude: 33.768, longitude: -84.373 },
];

const TABS: { key: Visibility; label: string }[] = [
  { key: 'public', label: 'Public' },
  { key: 'friends', label: 'Friends' },
];

const INITIAL_REGION = {
  latitude: 33.7756,
  longitude: -84.3963,
  latitudeDelta: 0.25,
  longitudeDelta: 0.25,
};

export default function MapScreen() {
  const [tab, setTab] = useState<Visibility>('public');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const mapRef = useRef<MapView>(null);
  const textColor = useThemeColor({}, 'text');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DATA.filter((p) => p.visibility === tab).filter(
      (p) =>
        q === '' ||
        p.name.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q)
    );
  }, [tab, query]);

  // Re-fit the map whenever the visible set of places changes
  useEffect(() => {
    setSelectedId(null);
    if (filtered.length === 0) return;
    mapRef.current?.fitToCoordinates(
      filtered.map((p) => ({ latitude: p.latitude, longitude: p.longitude })),
      {
        edgePadding: { top: 60, right: 60, bottom: 60, left: 60 },
        animated: true,
      }
    );
  }, [filtered]);

  const focusPlace = (place: Place) => {
    setSelectedId(place.id);
    mapRef.current?.animateToRegion(
      {
        latitude: place.latitude,
        longitude: place.longitude,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      },
      400
    );
  };

  return (
    <View style={styles.container}>
      {/* Map (top) */}
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={INITIAL_REGION}
      >
        {filtered.map((place) => (
          <Marker
            key={place.id}
            coordinate={{ latitude: place.latitude, longitude: place.longitude }}
            title={place.name}
            description={place.location}
            pinColor={place.visibility === 'public' ? '#2f95dc' : '#2ecc71'}
            onPress={() => setSelectedId(place.id)}
          />
        ))}
      </MapView>

      {/* Controls + table (bottom) */}
      <View style={styles.bottom}>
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
          extraData={selectedId}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => focusPlace(item)}
              style={[styles.row, item.id === selectedId && styles.rowSelected]}
            >
              <Text style={styles.cell}>{item.name}</Text>
              <Text style={styles.cell}>{item.location}</Text>
            </Pressable>
          )}
          ListEmptyComponent={
            <Text style={styles.empty}>No {tab} results found.</Text>
          }
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  bottom: {
    flex: 1,
    paddingTop: 12,
    paddingHorizontal: 16,
  },
  tabs: {
    flexDirection: 'row',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#888',
    overflow: 'hidden',
    marginBottom: 10,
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
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#888',
  },
  rowSelected: {
    backgroundColor: 'rgba(47,149,220,0.18)',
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
