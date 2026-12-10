import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FullWindowOverlay } from 'react-native-screens';
import BusynessPrompt from '@/features/busyness/components/BusynessPrompt';
import { useBackendPlaces, usePlaceLocations } from '@/features/places/usePlaces';
import { useBusynessPromptSchedule } from '@/features/busyness/hooks/useBusynessPromptSchedule';
import { useUserLocation } from '@/hooks/useUserLocation';
import { submitBusynessReport } from '@/features/busyness/api';
import { useRemoteConfig } from '@/features/config/remoteConfig';

export default function BusynessPromptOverlay() {
  const insets = useSafeAreaInsets();
  const config = useRemoteConfig();
  const { position, permission, refreshPosition } = useUserLocation();
  const { nearby, nearbyLoaded, loading } = useBackendPlaces(position, "");
  const { places } = usePlaceLocations(nearby);
  const { prompt: scheduledPrompt, atPlace, dismissPrompt } = useBusynessPromptSchedule({
    position,
    permission,
    refreshPosition,
    places,
    placesReady: nearbyLoaded && !loading,
    promptDelayMs: config.promptDelayMs,
    repromptMs: config.repromptMs,
    radiusMeters: config.atPlaceRadiusMeters,
  });

  if (!config.promptsEnabled || !atPlace || !scheduledPrompt) return null;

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
          key={`${scheduledPrompt.placeId}:${scheduledPrompt.shownAt}`}
          placeId={atPlace.id}
          placeName={atPlace.name}
          timeoutMs={config.promptTimeoutMs}
          onAnswer={async (level) => {
            await submitBusynessReport(atPlace.id, level, atPlace.name);
          }}
          onDismiss={dismissPrompt}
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
