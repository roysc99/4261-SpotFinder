import { Link, Stack, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet } from "react-native";

import { Text, View } from "@/components/Themed";
import { cardShadow, fonts, radius, useTheme, type Palette } from "@/constants/theme";
import { usePlaceBusyness } from "@/hooks/usePlaceBusyness";
import PlaceAccountActions from "@/components/PlaceAccountActions";

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default function PlaceDetailsScreen() {
  const params = useLocalSearchParams<{
    id?: string | string[];
    name?: string | string[];
    category?: string | string[];
    address?: string | string[];
  }>();
  const id = first(params.id);
  const name = first(params.name) || "Place details";
  const category = (first(params.category) || "Place").replace(/_/g, " ");
  const address = first(params.address);
  const { states, loading, refresh } = usePlaceBusyness(id ? [{ id }] : []);
  const state = id ? states[id] : undefined;
  const summary = state?.status === "ready" ? state.data : undefined;

  const c = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);
  const LEVELS = {
    plenty: { label: "Plenty of seats", color: c.forest },
    few: { label: "Few seats", color: c.gold },
    full: { label: "Full", color: c.danger },
    unknown: { label: "No estimate yet", color: c.muted },
  };
  const [mapError, setMapError] = useState(false);

  const openMaps = async () => {
    if (!id) return;
    setMapError(false);
    try {
      await Linking.openURL(
        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}&query_place_id=${encodeURIComponent(id)}`,
      );
    } catch {
      setMapError(true);
    }
  };

  return (
    <ScrollView
      style={{ backgroundColor: c.background }}
      contentContainerStyle={s.container}
      showsVerticalScrollIndicator={false}
    >
      <Stack.Screen
        options={{
          title: name,
          headerBackTitle: "Return",
          headerBackButtonMenuEnabled: false,
        }}
      />
      {!id ? (
        <View style={s.card}>
          <Text>No place selected.</Text>
          <Link href="/(tabs)/map" style={s.link}>Return</Link>
        </View>
      ) : (
        <>
          <View style={s.heading}>
            <Text style={s.category}>{category}</Text>
            <Text style={s.name}>{name}</Text>
            <Text style={s.address}>
              {address || "Address unavailable"}
            </Text>
          </View>

          <View style={s.card}>
            <View style={s.sectionHeading}>
              <Text style={s.sectionTitle}>Seating availability</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Refresh seating availability"
                accessibilityState={{ disabled: loading, busy: loading }}
                onPress={refresh}
                disabled={loading}
                style={({ pressed }) => [s.refresh, (pressed || loading) && s.dimmed]}
              >
                <Text style={s.link}>{loading ? "Refreshing…" : "Refresh"}</Text>
              </Pressable>
            </View>

            {(["live", "historical"] as const).map((source) => {
              const report = summary?.[source];
              const level = report ? LEVELS[report.level] : undefined;
              const isLive = source === "live";
              return (
                <View key={source} style={[s.reportGroup, !isLive && s.historyGroup]}>
                  <Text style={s.reportTitle}>{isLive ? "Live · last hour" : "Usually at this time"}</Text>
                  {!state && (
                    <Text style={s.status}>
                      {isLive ? "Loading live reports..." : "Checking what’s usual here..."}
                    </Text>
                  )}
                  {state?.status === "error" && (
                    <Text style={s.status}>
                      {isLive ? "Couldn’t load live reports." : "Couldn’t load the usual seating info."}{" "}
                      Tap refresh to try again.
                    </Text>
                  )}
                  {report && level && (
                    <>
                      {!isLive && report.level === "unknown" ? (
                        <Text style={s.caption}>Need more reports to show what’s usual here.</Text>
                      ) : (
                        <View style={[s.badge, { borderColor: level.color }]}>
                          <View style={[s.dot, { backgroundColor: level.color }]} />
                          <Text style={s.level}>
                            {report.level === "unknown" ? "No recent reports" : level.label}
                          </Text>
                        </View>
                      )}
                      {(isLive || report.level !== "unknown") && (
                        <Text style={s.caption}>
                          {report.reportCount}{" "}
                          {report.reportCount === 1 ? "report" : "reports"}{" "}
                          {isLive ? "in the last hour" : "from past weeks at this time"}
                          {isLive && report.latestReportAt
                            ? ` · Latest ${new Date(report.latestReportAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
                            : ''}
                        </Text>
                      )}
                    </>
                  )}
                </View>
              );
            })}
          </View>

          <PlaceAccountActions key={id} placeId={id} placeName={name} category={category} address={address || ''}>
            <Pressable
              accessibilityRole="link"
              onPress={() => void openMaps()}
              style={({ pressed }) => [s.button, pressed && s.dimmed]}
            >
              <Text style={s.buttonText}>Open in Google Maps</Text>
            </Pressable>
            {mapError && (
              <Text style={s.caption}>Could not open Google Maps. Please try again.</Text>
            )}
          </PlaceAccountActions>
        </>
      )}
    </ScrollView>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    container: { padding: 16, gap: 12, paddingBottom: 24 },
    heading: { gap: 4, backgroundColor: "transparent" },
    category: {
      fontFamily: fonts.hand,
      fontSize: 18,
      color: c.forest,
    },
    name: { fontFamily: fonts.serif, fontSize: 26, lineHeight: 31 },
    address: { fontSize: 13, lineHeight: 18, color: c.muted },
    card: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: radius.md,
      padding: 12,
      gap: 8,
      ...cardShadow,
    },
    sectionHeading: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'transparent' },
    sectionTitle: { fontFamily: fonts.serif, fontSize: 18 },
    refresh: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4 },
    reportGroup: { gap: 5, backgroundColor: "transparent" },
    historyGroup: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border, paddingTop: 10 },
    reportTitle: { fontSize: 13, fontWeight: "600" },
    caption: { fontSize: 12, lineHeight: 17, color: c.muted },
    status: { paddingVertical: 4, fontSize: 13 },
    link: { color: c.tint, fontWeight: "600" },
    badge: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      borderWidth: 1.5,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 5,
      backgroundColor: "transparent",
    },
    dot: { width: 8, height: 8, borderRadius: 4 },
    level: { fontFamily: fonts.serif, fontSize: 15, flexShrink: 1, backgroundColor: "transparent" },
    button: {
      backgroundColor: c.tint,
      borderRadius: radius.md,
      minHeight: 44,
      padding: 11,
      alignItems: "center",
      justifyContent: "center",
    },
    buttonText: { color: c.onTint, fontSize: 15, fontWeight: "700" },
    dimmed: { opacity: 0.55 },
  });
