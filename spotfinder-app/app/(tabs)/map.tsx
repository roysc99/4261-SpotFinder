import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Platform, Pressable, StyleSheet, TextInput } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';

import BusynessPrompt from '@/components/BusynessPrompt';
import { Text, View, useThemeColor } from '@/components/Themed';
import type { Place, Visibility } from '@/data/places';
import { useBackendPlaces } from '@/hooks/useBackendPlaces';
import { usePlaceBusyness, type BusynessState } from '@/hooks/usePlaceBusyness';
import { usePlaceLocations } from '@/hooks/usePlaceLocations';
import { useUserLocation } from '@/hooks/useUserLocation';
import { submitBusynessReport } from '@/lib/busynessApi';
import { nearestWithin } from '@/lib/geo';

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

const AT_PLACE_RADIUS_METERS = 100;

function formatCategory(category: string) {
  const text = category.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function shortAddress(address: string) {
  return address.split(',').slice(0, 2).join(',').trim();
}

function dedupe(places: Place[]) {
  const seen = new Set<string>();
  return places.filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)));
}

function busynessLabel(state: BusynessState | undefined) {
  if (!state) return 'Loading busyness...';
  if (state.status === 'error') return 'Busyness unavailable';
  if (state.data.level === 'unknown') return 'No recent reports';
  return formatCategory(state.data.level);
}

function busynessDetail(state: BusynessState | undefined) {
  if (!state) return '';
  if (state.status === 'error') return 'Pull down to retry';
  const { reportCount, latestReportAt } = state.data;
  const reports = `${reportCount} ${reportCount === 1 ? 'report' : 'reports'} in the last hour`;
  return latestReportAt
    ? `${reports} · Latest ${new Date(latestReportAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
    : reports;
}

export default function MapScreen() {
  const [tab, setTab] = useState<Visibility>('public');
  const [query, setQuery] = useState('');
  const [handledIds, setHandledIds] = useState<string[]>([]);

  const mapRef = useRef<MapView>(null);
  const textColor = useThemeColor({}, 'text');

  const { position, permission } = useUserLocation();

  const { nearby, results, loading, error } = useBackendPlaces(position, query);

  const allPlaces = useMemo(
    () => dedupe([...nearby, ...(results ?? [])]),
    [nearby, results]
  );
  const { places: located, error: coordsError } = usePlaceLocations(allPlaces);

  const visible = useMemo(() => {
    const ids = new Set((results ?? nearby).map((p) => p.id));
    return located.filter((p) => ids.has(p.id));
  }, [located, results, nearby]);

  const filtered = useMemo(
    () => visible.filter((p) => (p.visibility ?? 'public') === tab),
    [visible, tab]
  );
  const { states: busyness, loading: loadingBusyness, refresh: refreshBusyness } = usePlaceBusyness(filtered);

  const atPlace = useMemo(() => {
    const nearbyIds = new Set(nearby.map((p) => p.id));
    return nearestWithin(
      position,
      located.filter((p) => nearbyIds.has(p.id)),
      AT_PLACE_RADIUS_METERS
    );
  }, [position, located, nearby]);

  useEffect(() => {
    if (filtered.length === 0) return;
    mapRef.current?.fitToCoordinates(
      filtered.map((p) => ({ latitude: p.latitude, longitude: p.longitude })),
      {
        edgePadding: { top: 60, right: 60, bottom: 60, left: 60 },
        animated: true,
      }
    );
  }, [filtered]);

  const openPlace = (place: Place) => {
    router.push({
      pathname: '/place/[id]',
      params: {
        id: place.id,
        name: place.name,
        category: place.category,
        address: place.formattedAddress,
      },
    });
  };

  const showPrompt = atPlace !== null && !handledIds.includes(atPlace.id);

  const emptyMessage = loading
    ? 'Loading places...'
    : (error ?? coordsError)
      ? (error ?? coordsError)
      : permission === 'denied' && query.trim() === ''
        ? 'Allow location access to see places near you, or search by name.'
        : query.trim() !== ''
          ? `No ${tab} results for "${query.trim()}".`
          : `No ${tab} places nearby.`;

  return (
    <View style={styles.container}>
      {/* Map (top) */}
      <View style={styles.mapWrap}>
        <MapView
          ref={mapRef}
          style={styles.map}
          initialRegion={INITIAL_REGION}
          // Expo Go on iOS only ships Apple Maps; Google Maps there needs a dev build
          provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
          showsUserLocation
        >
          {filtered.map((place) => (
            <Marker
              key={place.id}
              coordinate={{ latitude: place.latitude, longitude: place.longitude }}
              title={place.name}
              description={`${shortAddress(place.formattedAddress)} · ${busynessLabel(busyness[place.id])}`}
              pinColor={(place.visibility ?? 'public') === 'public' ? '#2f95dc' : '#2ecc71'}
              onPress={() => openPlace(place)}
            />
          ))}
        </MapView>

        {showPrompt && atPlace && (
          <View style={styles.promptWrap} pointerEvents="box-none">
            <BusynessPrompt
              key={atPlace.id}
              placeName={atPlace.name}
              onAnswer={async (level) => {
                await submitBusynessReport(atPlace.id, level);
                refreshBusyness();
              }}
              onDismiss={() => setHandledIds((ids) => [...ids, atPlace.id])}
            />
          </View>
        )}
      </View>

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
          placeholder="Search places by name..."
          placeholderTextColor="#999"
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="while-editing"
          returnKeyType="search"
          maxLength={100}
        />

        <View style={[styles.row, styles.headerRow]}>
          <Text style={[styles.cell, styles.headerText]}>Name</Text>
          <Text style={[styles.cell, styles.headerText]}>Address</Text>
        </View>

        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          extraData={busyness}
          refreshing={loadingBusyness}
          onRefresh={refreshBusyness}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => openPlace(item)}
              accessibilityRole="button"
              accessibilityLabel={`View details for ${item.name}`}
              style={styles.row}
            >
              <View style={styles.cell}>
                <Text style={styles.placeName}>{item.name}</Text>
                <Text style={styles.category}>{formatCategory(item.category)}</Text>
                <Text style={styles.busyness}>Busyness: {busynessLabel(busyness[item.id])}</Text>
                <Text style={styles.category}>{busynessDetail(busyness[item.id])}</Text>
              </View>
              <Text style={styles.cell}>{shortAddress(item.formattedAddress)}</Text>
            </Pressable>
          )}
          ListEmptyComponent={<Text style={styles.empty}>{emptyMessage}</Text>}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  mapWrap: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  promptWrap: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    backgroundColor: 'transparent',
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
  headerRow: {
    borderBottomWidth: 2,
  },
  headerText: {
    fontWeight: 'bold',
  },
  cell: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  placeName: {
    fontWeight: '600',
  },
  category: {
    fontSize: 12,
    opacity: 0.6,
    marginTop: 2,
  },
  busyness: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 6,
  },
  empty: {
    textAlign: 'center',
    marginTop: 32,
    opacity: 0.6,
  },
});
