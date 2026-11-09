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
            <View style={s.rule} />
            <Text style={s.address}>
              {address || "Address unavailable"}
            </Text>
          </View>

          <View style={s.card}>
            <Text style={s.sectionTitle}>Seating availability</Text>

            {(["live", "historical"] as const).map((source) => {
              const report = summary?.[source];
              const level = report ? LEVELS[report.level] : undefined;
              const isLive = source === "live";
              return (
                <View key={source} style={[s.reportGroup, !isLive && s.historyGroup]}>
                  <Text style={s.reportTitle}>{isLive ? "Live reports" : "Usually at this time"}</Text>
                  <Text style={s.caption}>
                    {isLive
                      ? "Community reports from the last hour."
                      : "What seating is usually like around this time."}
                  </Text>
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
                      <View style={[s.badge, { borderColor: level.color }]}>
                        <View style={[s.dot, { backgroundColor: level.color }]} />
                        <Text style={s.level}>
                          {report.level === "unknown"
                            ? isLive ? "No recent reports" : "Not enough reports yet"
                            : isLive ? level.label : `Usually ${level.label.toLowerCase()} at this time`}
                        </Text>
                      </View>
                      {(isLive || report.level !== "unknown") && (
                        <Text>
                          {report.reportCount}{" "}
                          {report.reportCount === 1 ? "report" : "reports"}{" "}
                          {isLive ? "in the last hour" : "from past weeks at this time"}
                        </Text>
                      )}
                      {report.latestReportAt && (
                        <Text style={s.caption}>
                          {isLive ? "Latest report: " : "Latest matching report: "}
                          {new Date(report.latestReportAt).toLocaleString()}
                        </Text>
                      )}
                      {!isLive && report.level === "unknown" && (
                        <Text style={s.caption}>
                          A few more reports will help show what’s usual here.
                        </Text>
                      )}
                    </>
                  )}
                </View>
              );
            })}

            <Pressable
              accessibilityRole="button"
              onPress={refresh}
              disabled={loading}
              style={({ pressed }) => [
                s.buttonOutline,
                (pressed || loading) && s.dimmed,
              ]}
            >
              <Text style={s.buttonOutlineText}>
                {loading ? "Refreshing..." : "Refresh seating availability"}
              </Text>
            </Pressable>
          </View>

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
          <PlaceAccountActions key={id} placeId={id} placeName={name} category={category} address={address || ''} />
        </>
      )}
    </ScrollView>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    container: { padding: 20, gap: 22, paddingBottom: 40 },
    heading: { gap: 6, backgroundColor: "transparent" },
    category: {
      fontFamily: fonts.hand,
      fontSize: 24,
      color: c.forest,
    },
    name: { fontFamily: fonts.serif, fontSize: 32, lineHeight: 38, },
    rule: {
      height: 3,
      width: 48,
      borderRadius: 2,
      backgroundColor: c.highlight,
      marginVertical: 6,
    },
    address: { fontSize: 15, lineHeight: 22, color: c.muted },
    card: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: radius.lg,
      padding: 18,
      gap: 12,
      ...cardShadow,
    },
    sectionTitle: { fontFamily: fonts.serif, fontSize: 21, },
    reportGroup: { gap: 8, backgroundColor: "transparent" },
    historyGroup: { borderTopWidth: 1, borderColor: c.border, paddingTop: 16, marginTop: 4 },
    reportTitle: { fontSize: 15, fontWeight: "600" },
    caption: { fontSize: 14, lineHeight: 21, color: c.muted },
    status: { paddingVertical: 12 },
    link: { color: c.tint, fontWeight: "600" },
    badge: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      borderWidth: 1.5,
      borderRadius: 999,
      paddingHorizontal: 14,
      paddingVertical: 8,
      backgroundColor: "transparent",
    },
    dot: { width: 10, height: 10, borderRadius: 5 },
    level: { fontFamily: fonts.serif, fontSize: 18, flexShrink: 1, backgroundColor: "transparent" },
    button: {
      backgroundColor: c.tint,
      borderRadius: radius.md,
      padding: 15,
      alignItems: "center",
    },
    buttonText: { color: c.onTint, fontSize: 16, fontWeight: "700" },
    buttonOutline: {
      borderWidth: 1.5,
      borderColor: c.tint,
      borderRadius: radius.md,
      padding: 13,
      alignItems: "center",
      marginTop: 4,
    },
    buttonOutlineText: { color: c.tint, fontSize: 15, fontWeight: "700" },
    dimmed: { opacity: 0.55 },
  });
