import { useEffect, useMemo, useState } from "react";
import { AppState, Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FullWindowOverlay } from "react-native-screens";

import BusynessPrompt from "@/components/BusynessPrompt";
import { useBackendPlaces } from "@/hooks/useBackendPlaces";
import { usePlaceLocations } from "@/hooks/usePlaceLocations";
import { useUserLocation } from "@/hooks/useUserLocation";
import { submitBusynessReport } from "@/lib/busynessApi";
import { nearestWithin } from "@/lib/geo";

const AT_PLACE_RADIUS_METERS = 100;
const PROMPT_DELAY_MS = 2 * 60_000;

export default function BusynessPromptOverlay() {
  const insets = useSafeAreaInsets();
  const { position } = useUserLocation();
  const { nearby } = useBackendPlaces(position, "");
  const { places } = usePlaceLocations(nearby);
  const [handledIds, setHandledIds] = useState<string[]>([]);
  const [readyPlaceId, setReadyPlaceId] = useState<string | null>(null);
  const [appActive, setAppActive] = useState(
    () => AppState.currentState !== "background",
  );
  const atPlace = useMemo(
    () => nearestWithin(position, places, AT_PLACE_RADIUS_METERS),
    [position, places],
  );
  const eligiblePlaceId =
    appActive && atPlace && !handledIds.includes(atPlace.id)
      ? atPlace.id
      : null;

  useEffect(() => {
    setReadyPlaceId(null);
    if (!eligiblePlaceId) return;
    const timer = setTimeout(
      () => setReadyPlaceId(eligiblePlaceId),
      PROMPT_DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, [eligiblePlaceId]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active" || state === "background")
        setAppActive(state === "active");
    });
    return () => subscription.remove();
  }, []);

  if (!atPlace || !eligiblePlaceId || readyPlaceId !== eligiblePlaceId)
    return null;

  const prompt = (
    <View
      pointerEvents="box-none"
      style={[
        styles.overlay,
        {
          top: insets.top + 56,
          left: insets.left + 16,
          right: insets.right + 16,
        },
      ]}
    >
      <View style={styles.prompt}>
        <BusynessPrompt
          key={atPlace.id}
          placeId={atPlace.id}
          placeName={atPlace.name}
          onAnswer={async (level) => {
            await submitBusynessReport(atPlace.id, level, atPlace.name);
          }}
          onDismiss={() =>
            setHandledIds((ids) =>
              ids.includes(atPlace.id) ? ids : [...ids, atPlace.id],
            )
          }
        />
      </View>
    </View>
  );

  if (Platform.OS === "ios") {
    return (
      <FullWindowOverlay>
        <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
          {prompt}
        </View>
      </FullWindowOverlay>
    );
  }
  return prompt;
}

const styles = StyleSheet.create({
  overlay: { position: "absolute", zIndex: 1000, alignItems: "center" },
  prompt: { width: "100%", maxWidth: 440 },
});
