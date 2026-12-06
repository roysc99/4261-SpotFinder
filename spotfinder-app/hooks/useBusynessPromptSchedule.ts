import { useEffect, useReducer, useRef, useState } from "react";
import { AppState } from "react-native";

import { useAuth } from "@/contexts/AuthContext";
import type { LocatedPlace } from "@/data/places";
import {
  emptyPromptSchedule,
  promptScheduleReducer,
} from "@/lib/busynessPromptSchedule";
import {
  readPromptSchedule,
  savePromptSchedule,
} from "@/lib/busynessPromptScheduleStorage";
import { getFirebaseAuth } from "@/lib/firebaseAuth";
import { nearestWithin, type Coords } from "@/lib/geo";

const AT_PLACE_RADIUS_METERS = 100;
const LOCATION_RETRY_MS = 30_000;

type Options = {
  position: Coords | null;
  permission: "unknown" | "granted" | "denied";
  refreshPosition: () => Promise<Coords | null>;
  places: LocatedPlace[];
  placesReady: boolean;
};

export function useBusynessPromptSchedule({
  position, permission, refreshPosition, places, placesReady,
}: Options) {
  const { user } = useAuth();
  const ownerId = useRef(user?.uid).current;
  const [state, dispatch] = useReducer(promptScheduleReducer, emptyPromptSchedule);
  const [hydrated, setHydrated] = useState(false);
  const [appActive, setAppActive] = useState(() => AppState.currentState === "active");
  const [foregroundSession, setForegroundSession] = useState(0);
  const [locationReady, setLocationReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!ownerId) return;
    void readPromptSchedule(ownerId).then((visit) => {
      if (!cancelled) dispatch({ type: "restore", visit });
    }).catch((error) => {
      console.warn("Could not restore the busyness prompt schedule.", error);
    }).finally(() => {
      if (!cancelled) setHydrated(true);
    });
    return () => {
      cancelled = true;
      // Preserve ordinary unmounts/restarts; discard this user's visit on sign-out.
      if (getFirebaseAuth().currentUser?.uid !== ownerId) {
        void savePromptSchedule(ownerId, null);
      }
    };
  }, [ownerId]);

  useEffect(() => {
    if (hydrated && ownerId && getFirebaseAuth().currentUser?.uid === ownerId) {
      void savePromptSchedule(ownerId, state.visit);
    }
  }, [hydrated, ownerId, state.visit]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (status) => {
      setLocationReady(false);
      setAppActive(status === "active");
      if (status === "active") setForegroundSession((session) => session + 1);
      else dispatch({ type: "pause" });
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!appActive || permission === "unknown") return;
    let cancelled = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const confirmLocation = async () => {
      try {
        const current = await refreshPosition();
        if (cancelled) return;
        if (current) {
          setLocationReady(true);
          return;
        }
      } catch (error) {
        console.warn("Could not refresh location for the busyness prompt.", error);
      }
      if (!cancelled) retry = setTimeout(() => void confirmLocation(), LOCATION_RETRY_MS);
    };
    void confirmLocation();
    return () => {
      cancelled = true;
      clearTimeout(retry);
    };
  }, [appActive, foregroundSession, permission, refreshPosition]);

  const atPlace = position && placesReady
    ? nearestWithin(position, places, AT_PLACE_RADIUS_METERS)
    : null;
  const placeId = atPlace?.id ?? null;

  useEffect(() => {
    if (hydrated && appActive && locationReady && placesReady && position) {
      dispatch({ type: "location", placeId, now: Date.now() });
    }
  }, [hydrated, appActive, locationReady, placesReady, position, placeId]);

  useEffect(() => {
    const visit = state.visit;
    if (!hydrated || !appActive || !locationReady || !placesReady || !visit) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const checkDuePrompt = async () => {
      if (cancelled || AppState.currentState !== "active") return;
      try {
        const current = await refreshPosition();
        if (cancelled || AppState.currentState !== "active") return;
        if (current) {
          const currentPlace = nearestWithin(current, places, AT_PLACE_RADIUS_METERS);
          const now = Date.now();
          dispatch({ type: "location", placeId: currentPlace?.id ?? null, now });
          // Re-arm if the timer fired early or the device clock moved backwards.
          if (currentPlace?.id === visit.placeId && now < visit.nextPromptAt) {
            timer = setTimeout(() => void checkDuePrompt(), visit.nextPromptAt - now);
            return;
          }
          dispatch({ type: "show", placeId: visit.placeId, now });
          return;
        }
      } catch (error) {
        console.warn("Could not verify location for the busyness prompt.", error);
      }
      if (!cancelled) timer = setTimeout(() => void checkDuePrompt(), LOCATION_RETRY_MS);
    };
    timer = setTimeout(() => void checkDuePrompt(), Math.max(0, visit.nextPromptAt - Date.now()));
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [hydrated, appActive, locationReady, placesReady, state.visit, places, refreshPosition]);

  const prompt = state.prompt;
  return {
    prompt: appActive && locationReady && atPlace?.id === prompt?.placeId ? prompt : null,
    atPlace,
    dismissPrompt: () => {
      if (prompt) dispatch({ type: "dismiss", prompt });
    },
  };
}
