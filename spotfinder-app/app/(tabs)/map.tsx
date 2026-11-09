import { router } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Platform, Pressable, StyleSheet } from "react-native";
import MapView, { Marker, PROVIDER_GOOGLE } from "react-native-maps";

import BusynessPrompt from "@/components/BusynessPrompt";
import SearchField from "@/components/SearchField";
import Segmented from "@/components/Segmented";
import { Text, View } from "@/components/Themed";
import { fonts, radius, useTheme, type Palette } from "@/constants/theme";
import type { Place, Visibility } from "@/data/places";
import { useBackendPlaces } from "@/hooks/useBackendPlaces";
import { usePlaceBusyness, type BusynessState } from "@/hooks/usePlaceBusyness";
import { usePlaceLocations } from "@/hooks/usePlaceLocations";
import { useUserLocation } from "@/hooks/useUserLocation";
import { submitBusynessReport } from "@/lib/busynessApi";
import { nearestWithin } from "@/lib/geo";

const TABS: { key: Visibility; label: string }[] = [
  { key: "public", label: "Public" },
  { key: "friends", label: "Friends" },
];

const INITIAL_REGION = {
  latitude: 33.7756,
  longitude: -84.3963,
  latitudeDelta: 0.25,
  longitudeDelta: 0.25,
};

const AT_PLACE_RADIUS_METERS = 200;

function formatCategory(category: string) {
  const text = category.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function shortAddress(address: string) {
  return address.split(",").slice(0, 2).join(",").trim();
}

function dedupe(places: Place[]) {
  const seen = new Set<string>();
  return places.filter((p) =>
    seen.has(p.id) ? false : (seen.add(p.id), true),
  );
}

function busynessLabel(
  state: BusynessState | undefined,
  source: "live" | "historical",
) {
  const title = source === "live" ? "Live" : "Usually";
  if (!state) return `${title}: Loading...`;
  if (state.status === "error") return `${title}: Couldn’t load reports`;
  const report = state.data[source];
  if (report.level === "unknown") {
    return source === "live"
      ? "Live: No recent reports"
      : "Usually: Not enough reports yet";
  }
  const label = { plenty: "Plenty of seats", few: "Few seats", full: "Full" }[
    report.level
  ];
  return source === "historical"
    ? `Usually ${label.toLowerCase()} at this time`
    : `Live: ${label}`;
}

function busynessDetail(
  state: BusynessState | undefined,
  source: "live" | "historical",
) {
  if (!state) return "";
  if (state.status === "error") return "Pull down to retry";
  const { level, reportCount, latestReportAt } = state.data[source];
  if (level === "unknown") {
    return source === "live"
      ? "No reports in the last hour"
      : "More reports will help show what’s usual here";
  }
  if (source === "historical") {
    return `${reportCount} past reports around this time of week`;
  }
  const reports = `${reportCount} ${reportCount === 1 ? "report" : "reports"} in the last hour`;
  return latestReportAt
    ? `${reports} · Latest ${new Date(latestReportAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`
    : reports;
}

function busynessColor(
  state: BusynessState | undefined,
  c: Palette,
  source: "live" | "historical",
  fallback = c.muted,
) {
  if (!state || state.status === "error") return fallback;
  switch (state.data[source].level) {
    case "plenty":
      return c.forest;
    case "few":
      return c.gold;
    case "full":
      return c.danger;
    default:
      return fallback;
  }
}

export default function MapScreen() {
  const [tab, setTab] = useState<Visibility>("public");
  const [query, setQuery] = useState("");
  const [handledIds, setHandledIds] = useState<string[]>([]);

  const mapRef = useRef<MapView>(null);
  const c = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);

  const { position, permission } = useUserLocation();

  const { nearby, results, loading, error } = useBackendPlaces(position, query);

  const allPlaces = useMemo(
    () => dedupe([...nearby, ...(results ?? [])]),
    [nearby, results],
  );
  const { places: located, error: coordsError } = usePlaceLocations(allPlaces);

  const visible = useMemo(() => {
    const ids = new Set((results ?? nearby).map((p) => p.id));
    return located.filter((p) => ids.has(p.id));
  }, [located, results, nearby]);

  const filtered = useMemo(
    () => visible.filter((p) => (p.visibility ?? "public") === tab),
    [visible, tab],
  );
  const {
    states: busyness,
    loading: loadingBusyness,
    refresh: refreshBusyness,
  } = usePlaceBusyness(filtered);

  const atPlace = useMemo(() => {
    const nearbyIds = new Set(nearby.map((p) => p.id));
    return nearestWithin(
      position,
      located.filter((p) => nearbyIds.has(p.id)),
      AT_PLACE_RADIUS_METERS,
    );
  }, [position, located, nearby]);

  useEffect(() => {
    if (filtered.length === 0) return;
    mapRef.current?.fitToCoordinates(
      filtered.map((p) => ({ latitude: p.latitude, longitude: p.longitude })),
      {
        edgePadding: { top: 60, right: 60, bottom: 60, left: 60 },
        animated: true,
      },
    );
  }, [filtered]);

  const openPlace = (place: Place) => {
    router.push({
      pathname: "/place/[id]",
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
    ? "Loading places..."
    : (error ?? coordsError)
      ? (error ?? coordsError)
      : permission === "denied" && query.trim() === ""
        ? "Allow location access to see places near you, or search by name."
        : query.trim() !== ""
          ? `No ${tab} results for "${query.trim()}".`
          : `No ${tab} places nearby.`;

  return (
    <View style={s.container}>
      {/* Map (top) */}
      <View style={s.mapWrap}>
        <MapView
          ref={mapRef}
          style={s.map}
          initialRegion={INITIAL_REGION}
          // Expo Go on iOS only ships Apple Maps; Google Maps there needs a dev build
          provider={Platform.OS === "android" ? PROVIDER_GOOGLE : undefined}
          showsUserLocation
        >
          {filtered.map((place) => (
            <Marker
              key={place.id}
              coordinate={{
                latitude: place.latitude,
                longitude: place.longitude,
              }}
              title={place.name}
              description={`${shortAddress(place.formattedAddress)} · ${busynessLabel(busyness[place.id], "live")} · ${busynessLabel(busyness[place.id], "historical")}`}
              pinColor={busynessColor(
                busyness[place.id],
                c,
                "live",
                (place.visibility ?? "public") === "public" ? c.tint : c.forest,
              )}
              onPress={() => openPlace(place)}
            />
          ))}
        </MapView>

        {showPrompt && atPlace && (
          <View style={s.promptWrap} pointerEvents="box-none">
            <BusynessPrompt
              key={atPlace.id}
              placeName={atPlace.name}
              onAnswer={async (level) => {
                await submitBusynessReport(atPlace.id, level, atPlace.name);
                refreshBusyness();
              }}
              onDismiss={() => setHandledIds((ids) => [...ids, atPlace.id])}
            />
          </View>
        )}
      </View>

      {/* Controls + list (bottom sheet look) */}
      <View style={s.bottom}>
        <Segmented options={TABS} value={tab} onChange={setTab} />

        <SearchField
          placeholder="Search places by name..."
          value={query}
          onChangeText={setQuery}
          maxLength={100}
        />

        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          extraData={busyness}
          refreshing={loadingBusyness}
          onRefresh={refreshBusyness}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => openPlace(item)}
              accessibilityRole="button"
              accessibilityLabel={`View details for ${item.name}`}
              style={({ pressed }) => [s.card, pressed && s.cardPressed]}
            >
              <View style={s.cardMain}>
                <Text style={s.placeName}>{item.name}</Text>
                <Text style={s.category}>{formatCategory(item.category)}</Text>
                {(["live", "historical"] as const).map((source) => (
                  <View key={source} style={s.reportGroup}>
                    <View style={s.busyRow}>
                      <View
                        style={[
                          s.dot,
                          {
                            backgroundColor: busynessColor(
                              busyness[item.id],
                              c,
                              source,
                            ),
                          },
                        ]}
                      />
                      <Text style={s.busyness}>
                        {busynessLabel(busyness[item.id], source)}
                      </Text>
                    </View>
                    <Text style={s.detail}>
                      {busynessDetail(busyness[item.id], source)}
                    </Text>
                  </View>
                ))}
              </View>
              <Text style={s.address}>
                {shortAddress(item.formattedAddress)}
              </Text>
            </Pressable>
          )}
          ListEmptyComponent={<Text style={s.empty}>{emptyMessage}</Text>}
        />
      </View>
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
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
      position: "absolute",
      left: 12,
      right: 12,
      bottom: 32,
      backgroundColor: "transparent",
    },
    bottom: {
      flex: 1,
      marginTop: -20,
      paddingTop: 14,
      paddingHorizontal: 20,
      backgroundColor: c.background,
      borderTopLeftRadius: 22,
      borderTopRightRadius: 22,
      borderTopWidth: 1,
      borderColor: c.border,
    },
    list: {
      gap: 10,
      paddingBottom: 20,
    },
    card: {
      flexDirection: "row",
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: radius.md,
      padding: 14,
      gap: 12,
    },
    cardPressed: {
      backgroundColor: c.chip,
    },
    cardMain: {
      flex: 1.5,
      backgroundColor: "transparent",
    },
    placeName: {
      fontFamily: fonts.serif,
      fontSize: 17,
    },
    category: {
      fontSize: 12,
      color: c.muted,
      marginTop: 2,
    },
    reportGroup: {
      backgroundColor: "transparent",
    },
    busyRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 8,
      backgroundColor: "transparent",
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    busyness: {
      fontSize: 13,
      fontWeight: "600",
      flexShrink: 1,
    },
    detail: {
      fontSize: 12,
      color: c.muted,
      marginTop: 2,
    },
    address: {
      flex: 1,
      fontSize: 12,
      color: c.muted,
      textAlign: "right",
    },
    empty: {
      textAlign: "center",
      marginTop: 32,
      fontFamily: fonts.serifItalic,
      color: c.muted,
    },
  });
