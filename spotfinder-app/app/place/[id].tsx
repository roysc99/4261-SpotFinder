import { Link, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet } from "react-native";

import { Text, View, useThemeColor } from "@/components/Themed";
import { usePlaceBusyness } from "@/hooks/usePlaceBusyness";

const LEVELS = {
  quiet: { label: "Quiet", color: "#2ecc71" },
  moderate: { label: "Moderate", color: "#f5a623" },
  busy: { label: "Busy", color: "#e74c3c" },
  unknown: { label: "No recent reports", color: "#888" },
};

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
  const level = summary ? LEVELS[summary.level] : undefined;
  const backgroundColor = useThemeColor({}, "background");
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
      style={{ backgroundColor }}
      contentContainerStyle={styles.container}
    >
      <Stack.Screen
        options={{
          title: name,
          headerBackTitle: "Return",
          headerBackButtonMenuEnabled: false,
        }}
      />
      {!id ? (
        <View style={styles.card}>
          <Text>No place selected.</Text>
          <Link href="/(tabs)/map">Return</Link>
        </View>
      ) : (
        <>
          <View style={styles.heading}>
            <Text style={styles.category}>{category}</Text>
            <Text style={styles.name}>{name}</Text>
            <Text style={styles.address}>
              {address || "Address unavailable"}
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Current busyness</Text>
            <Text style={styles.caption}>
              Based on community reports from the last hour.
            </Text>

            {!state && <Text style={styles.status}>Loading busyness...</Text>}
            {state?.status === "error" && (
              <Text style={styles.status}>
                Busyness is unavailable. Tap refresh to try again.
              </Text>
            )}
            {summary && level && (
              <>
                <View style={[styles.badge, { borderColor: level.color }]}>
                  <View
                    style={[styles.dot, { backgroundColor: level.color }]}
                  />
                  <Text style={styles.level}>{level.label}</Text>
                </View>
                <Text>
                  {summary.reportCount}{" "}
                  {summary.reportCount === 1 ? "report" : "reports"} in the last
                  hour
                </Text>
                {summary.latestReportAt && (
                  <Text style={styles.caption}>
                    Latest report:{" "}
                    {new Date(summary.latestReportAt).toLocaleString()}
                  </Text>
                )}
                {summary.level === "unknown" && (
                  <Text style={styles.caption}>
                    There aren’t enough recent reports to show how busy this
                    place is.
                  </Text>
                )}
              </>
            )}

            <Pressable
              accessibilityRole="button"
              onPress={refresh}
              disabled={loading}
              style={({ pressed }) => [
                styles.button,
                (pressed || loading) && styles.dimmed,
              ]}
            >
              <Text style={styles.buttonText}>
                {loading ? "Refreshing..." : "Refresh busyness"}
              </Text>
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="link"
            onPress={() => void openMaps()}
            style={({ pressed }) => [styles.button, pressed && styles.dimmed]}
          >
            <Text style={styles.buttonText}>Open in Google Maps</Text>
          </Pressable>
          {mapError && (
            <Text>Could not open Google Maps. Please try again.</Text>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 24, paddingBottom: 40 },
  heading: { gap: 8 },
  category: { fontSize: 14, textTransform: "capitalize", opacity: 0.65 },
  name: { fontSize: 28, fontWeight: "bold" },
  address: { fontSize: 16, lineHeight: 24 },
  card: {
    borderWidth: 1,
    borderColor: "#888",
    borderRadius: 16,
    padding: 18,
    gap: 14,
  },
  sectionTitle: { fontSize: 20, fontWeight: "600" },
  caption: { fontSize: 14, lineHeight: 21, opacity: 0.7 },
  status: { paddingVertical: 12 },
  badge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  level: { fontSize: 18, fontWeight: "600" },
  button: {
    backgroundColor: "#2377b0",
    borderRadius: 10,
    padding: 14,
    alignItems: "center",
  },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  dimmed: { opacity: 0.55 },
});
