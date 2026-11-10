import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
} from "react-native";

import { AccountButton } from "@/components/AccountControls";
import Stars from "@/components/Stars";
import { Text, View } from "@/components/Themed";
import { REVIEW_CATEGORIES } from "@/constants/reviews";
import {
  cardShadow,
  fonts,
  radius,
  useTheme,
  type Palette,
} from "@/constants/theme";
import { accountError } from "@/contexts/AuthContext";
import { useUserLocation } from "@/hooks/useUserLocation";
import { distanceMeters, type Coords } from "@/lib/geo";
import {
  fetchTopRatedCafes,
  type CafeRatingCategory,
  type RatedCafe,
} from "@/lib/placesApi";

const FILTERS: { key: CafeRatingCategory; label: string }[] = [
  { key: "overall", label: "General" },
  ...REVIEW_CATEGORIES.map(({ key, label }) => ({ key, label })),
];

export default function TopRatedCafes() {
  const [category, setCategory] = useState<CafeRatingCategory>("overall");
  const [cafes, setCafes] = useState<RatedCafe[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { position, permission } = useUserLocation();
  const positionRef = useRef<Coords | null>(null);
  const lastFetched = useRef<Coords | null>(null);
  const request = useRef(0);
  const focused = useRef(false);
  const c = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);

  useEffect(() => {
    positionRef.current = position;
  }, [position]);

  const refresh = useCallback(async () => {
    const coords = positionRef.current;
    if (!coords || !focused.current) return;
    const version = ++request.current;
    lastFetched.current = coords;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchTopRatedCafes(
        coords.latitude,
        coords.longitude,
      );
      if (version === request.current) setCafes(result);
    } catch (err) {
      if (version === request.current) {
        setError(accountError(err));
        lastFetched.current = null;
      }
    } finally {
      if (version === request.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!position || !focused.current) return;
    if (
      lastFetched.current &&
      distanceMeters(lastFetched.current, position) < 300
    )
      return;
    void refresh();
  }, [position, refresh]);

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      void refresh();
      return () => {
        focused.current = false;
        request.current++;
      };
    }, [refresh]),
  );

  const ranked = useMemo(
    () =>
      cafes
        .map((cafe) => ({
          ...cafe,
          distance:
            position &&
            typeof cafe.latitude === "number" &&
            typeof cafe.longitude === "number"
              ? distanceMeters(position, {
                  latitude: cafe.latitude,
                  longitude: cafe.longitude,
                })
              : null,
        }))
        .sort((a, b) => {
          const aScore = a.ratingSummary[category];
          const bScore = b.ratingSummary[category];
          if (aScore === null && bScore !== null) return 1;
          if (bScore === null && aScore !== null) return -1;
          const difference =
            (bScore ?? 0) - (aScore ?? 0) ||
            b.ratingSummary.reviewCount - a.ratingSummary.reviewCount;
          if (difference) return difference;
          const aDistance = a.distance ?? Infinity;
          const bDistance = b.distance ?? Infinity;
          return aDistance === bDistance ? 0 : aDistance - bDistance;
        }),
    [cafes, category, position],
  );
  const locating =
    permission === "unknown" || (permission === "granted" && !position);
  const emptyMessage =
    permission === "denied"
      ? "Enable location access to find cafés near you."
      : locating || loading
        ? "Finding cafés near you…"
        : error
          ? "Couldn’t load nearby cafés."
          : "No cafés found nearby yet.";

  return (
    <View style={s.content}>
      <View style={s.heading}>
        <Text style={s.title}>Top rated study spots near you</Text>
        <Text style={s.caption}>Rated by the SpotFinder community.</Text>
      </View>
      <View
        style={s.filters}
        accessibilityRole="radiogroup"
        accessibilityLabel="Rank cafés by"
      >
        {FILTERS.map(({ key, label }) => (
          <Pressable
            key={key}
            accessibilityRole="radio"
            accessibilityState={{ checked: category === key }}
            onPress={() => setCategory(key)}
            hitSlop={{ top: 4, bottom: 4 }}
            style={({ pressed }) => [
              s.filter,
              category === key && {
                backgroundColor: c.tint,
                borderColor: c.tint,
              },
              pressed && { opacity: 0.6 },
            ]}
          >
            <Text
              style={[
                s.filterText,
                { color: category === key ? c.onTint : c.muted },
              ]}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
      {error && (
        <View style={s.notice}>
          <Text accessibilityRole="alert" style={s.error}>
            {error}
          </Text>
          <AccountButton
            title="Try again"
            outline
            busy={loading}
            onPress={() => void refresh()}
          />
        </View>
      )}
      <FlatList
        data={ranked}
        keyExtractor={(item) => item.id}
        extraData={category}
        refreshing={loading}
        onRefresh={() => void refresh()}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => {
          const score = item.ratingSummary[category];
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`View details for ${item.name}`}
              onPress={() =>
                router.push({
                  pathname: "/place/[id]",
                  params: {
                    id: item.id,
                    name: item.name,
                    category: item.category,
                    address: item.formattedAddress,
                  },
                })
              }
              style={({ pressed }) => [s.card, pressed && { opacity: 0.6 }]}
            >
              <View style={s.cardHeading}>
                <Text numberOfLines={2} style={s.name}>
                  {item.name}
                </Text>
                <View style={s.score}>
                  {score !== null ? (
                    <>
                      <Stars rating={score} size={14} showNumber />
                      <Text style={s.caption}>
                        ({item.ratingSummary.reviewCount})
                      </Text>
                    </>
                  ) : (
                    <Text style={s.caption}>No ratings yet</Text>
                  )}
                </View>
              </View>
              <View style={s.cardHeading}>
                <Text numberOfLines={2} style={s.address}>
                  {item.formattedAddress}
                </Text>
                {item.distance !== null && (
                  <Text style={s.caption}>
                    {(item.distance / 1609.344).toFixed(1)} mi away
                  </Text>
                )}
              </View>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <View style={s.empty}>
            {(locating || loading) && (
              <ActivityIndicator
                color={c.tint}
                accessibilityLabel="Finding nearby cafés"
              />
            )}
            <Text style={s.caption}>{emptyMessage}</Text>
          </View>
        }
      />
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    content: { flex: 1, backgroundColor: "transparent" },
    heading: { gap: 3, marginBottom: 12, backgroundColor: "transparent" },
    title: { fontFamily: fonts.serif, fontSize: 21, lineHeight: 27 },
    caption: { color: c.muted, fontSize: 12, lineHeight: 17 },
    filters: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginBottom: 14,
      backgroundColor: "transparent",
    },
    filter: {
      minHeight: 36,
      paddingHorizontal: 11,
      paddingVertical: 7,
      justifyContent: "center",
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 999,
    },
    filterText: { fontSize: 12, fontWeight: "600" },
    list: { gap: 10, paddingBottom: 24 },
    card: {
      padding: 12,
      gap: 8,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: radius.md,
      ...cardShadow,
    },
    cardHeading: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
      backgroundColor: "transparent",
    },
    name: { flex: 1, fontFamily: fonts.serif, fontSize: 16 },
    score: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: "transparent",
    },
    address: { flex: 1, color: c.muted, fontSize: 12, lineHeight: 17 },
    notice: { gap: 8, marginBottom: 12, backgroundColor: "transparent" },
    error: { color: c.danger, fontSize: 13, lineHeight: 19 },
    empty: {
      alignItems: "center",
      paddingVertical: 28,
      gap: 10,
      backgroundColor: "transparent",
    },
  });
