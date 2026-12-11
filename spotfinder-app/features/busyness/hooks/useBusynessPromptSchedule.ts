import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useReducer, useRef, useState } from "react";
import { AppState } from "react-native";
import { useAuth } from "@/features/auth/AuthContext";
import type { LocatedPlace } from "@/features/places/api";
import { getFirebaseAuth } from "@/lib/firebaseAuth";
import { nearestWithin, type Coords } from "@/lib/geo";

// Dwell time, re-prompt interval and radius come from remote config (feature flags / A/B tests).
const LOCATION_RETRY_MS = 30_000;

// Store facts (when the visit began, when we last asked), not a computed deadline, so a
// dwell or re-prompt change from the ops dashboard applies to a visit already in progress.
type PromptSchedule = { placeId: string; arrivedAt: number; lastShownAt: number | null };
type ScheduledPrompt = { placeId: string; shownAt: number };
type PromptScheduleState = {
  visit: PromptSchedule | null;
  prompt: ScheduledPrompt | null;
};

type Action =
  | { type: "restore"; visit: PromptSchedule | null }
  | { type: "location"; placeId: string | null; now: number }
  | { type: "show"; placeId: string; now: number; delayMs: number; intervalMs: number }
  | { type: "dismiss"; prompt: ScheduledPrompt }
  | { type: "pause" };

function nextPromptAt(visit: PromptSchedule, delayMs: number, intervalMs: number) {
  return visit.lastShownAt === null ? visit.arrivedAt + delayMs : visit.lastShownAt + intervalMs;
}

function isPromptSchedule(value: unknown): value is PromptSchedule {
  const v = value as PromptSchedule | null;
  return (
    !!v &&
    typeof v.placeId === "string" &&
    Number.isFinite(v.arrivedAt) &&
    (v.lastShownAt === null || Number.isFinite(v.lastShownAt))
  );
}

const emptyPromptSchedule: PromptScheduleState = {
  visit: null,
  prompt: null,
};

function promptScheduleReducer(
  state: PromptScheduleState,
  action: Action,
): PromptScheduleState {
  switch (action.type) {
    case "restore":
      return { visit: action.visit, prompt: null };
    case "location":
      if (action.placeId === state.visit?.placeId) return state;
      if (!action.placeId) return state.visit ? emptyPromptSchedule : state;
      return {
        visit: { placeId: action.placeId, arrivedAt: action.now, lastShownAt: null },
        prompt: null,
      };
    case "show":
      if (
        state.visit?.placeId !== action.placeId ||
        action.now < nextPromptAt(state.visit, action.delayMs, action.intervalMs)
      )
        return state;
      return {
        visit: { ...state.visit, lastShownAt: action.now },
        prompt: { placeId: action.placeId, shownAt: action.now },
      };
    case "dismiss":
      // An old card may finish submitting or run its cleanup after a new card opens.
      if (
        state.prompt?.placeId !== action.prompt.placeId ||
        state.prompt.shownAt !== action.prompt.shownAt
      )
        return state;
      return { ...state, prompt: null };
    case "pause":
      return state.prompt ? { ...state, prompt: null } : state;
  }
}

// v2 changed the stored shape; v1 entries (a fixed deadline) are discarded on restore.
const storageKey = (userId: string) => `spotfinder:promptSchedule:v2:${userId}`;
const legacyStorageKey = (userId: string) => `spotfinder:promptSchedule:v1:${userId}`;
let writes: Promise<void> = Promise.resolve();

function savePromptSchedule(userId: string, visit: PromptSchedule | null) {
  // Keep a slow save from overwriting a newer deadline or a sign-out cleanup.
  writes = writes
    .then(async () => {
      if (visit)
        await AsyncStorage.setItem(storageKey(userId), JSON.stringify(visit));
      else await AsyncStorage.removeItem(storageKey(userId));
    })
    .catch((error) => {
      console.warn("Could not save the busyness prompt schedule.", error);
    });
  return writes;
}

export function useBusynessPromptSchedule({
  position,
  permission,
  refreshPosition,
  places,
  placesReady,
  promptDelayMs,
  repromptMs,
  radiusMeters,
}: {
  position: Coords | null;
  permission: "unknown" | "granted" | "denied";
  refreshPosition: () => Promise<Coords | null>;
  places: LocatedPlace[];
  placesReady: boolean;
  promptDelayMs: number;
  repromptMs: number;
  radiusMeters: number;
}) {
  const { user } = useAuth();
  const userId = useRef(user?.uid).current;
  const [state, dispatch] = useReducer(
    promptScheduleReducer,
    emptyPromptSchedule,
  );
  const [scheduleLoaded, setScheduleLoaded] = useState(false);
  const [isActive, setIsActive] = useState(
    () => AppState.currentState === "active",
  );
  const [locationReady, setLocationReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!userId) return;
    void writes
      .then(() => AsyncStorage.getItem(storageKey(userId)))
      .then((saved) => {
        void AsyncStorage.removeItem(legacyStorageKey(userId)).catch(() => {});
        const parsed: unknown = saved ? JSON.parse(saved) : null;
        const visit = isPromptSchedule(parsed) ? parsed : null;
        if (!cancelled) dispatch({ type: "restore", visit });
      })
      .catch((error) => {
        console.warn("Could not restore the busyness prompt schedule.", error);
      })
      .finally(() => {
        if (!cancelled) setScheduleLoaded(true);
      });
    return () => {
      cancelled = true;
      // Preserve ordinary unmounts/restarts; discard this user's visit on sign-out.
      if (getFirebaseAuth().currentUser?.uid !== userId) {
        void savePromptSchedule(userId, null);
      }
    };
  }, [userId]);

  useEffect(() => {
    if (
      scheduleLoaded &&
      userId &&
      getFirebaseAuth().currentUser?.uid === userId
    ) {
      void savePromptSchedule(userId, state.visit);
    }
  }, [scheduleLoaded, userId, state.visit]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (status) => {
      setIsActive(status === "active");
      if (status !== "active") {
        setLocationReady(false);
        dispatch({ type: "pause" });
      }
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!isActive || permission !== "granted") return;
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
        console.warn(
          "Could not refresh location for the busyness prompt.",
          error,
        );
      }
      if (!cancelled)
        retry = setTimeout(() => void confirmLocation(), LOCATION_RETRY_MS);
    };
    void confirmLocation();
    return () => {
      cancelled = true;
      clearTimeout(retry);
    };
  }, [isActive, permission, refreshPosition]);

  const atPlace =
    position && placesReady
      ? nearestWithin(position, places, radiusMeters)
      : null;
  const placeId = atPlace?.id ?? null;
  const canSchedule =
    scheduleLoaded && isActive && locationReady && placesReady;

  useEffect(() => {
    if (canSchedule && position) {
      dispatch({ type: "location", placeId, now: Date.now() });
    }
  }, [canSchedule, position, placeId]);

  // Recomputed from the current flags on every render, so a config refresh moves the deadline.
  const dueAt = state.visit ? nextPromptAt(state.visit, promptDelayMs, repromptMs) : null;

  useEffect(() => {
    const visit = state.visit;
    if (!canSchedule || !visit || dueAt === null) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const checkDuePrompt = async () => {
      if (cancelled || AppState.currentState !== "active") return;
      try {
        const current = await refreshPosition();
        if (cancelled || AppState.currentState !== "active") return;
        if (current) {
          const currentPlace = nearestWithin(
            current,
            places,
            radiusMeters,
          );
          const now = Date.now();
          dispatch({
            type: "location",
            placeId: currentPlace?.id ?? null,
            now,
          });
          // Re-arm if the timer fired early or the device clock moved backwards.
          if (currentPlace?.id === visit.placeId && now < dueAt) {
            timer = setTimeout(() => void checkDuePrompt(), dueAt - now);
            return;
          }
          dispatch({
            type: "show",
            placeId: visit.placeId,
            now,
            delayMs: promptDelayMs,
            intervalMs: repromptMs,
          });
          return;
        }
      } catch (error) {
        console.warn(
          "Could not verify location for the busyness prompt.",
          error,
        );
      }
      if (!cancelled)
        timer = setTimeout(() => void checkDuePrompt(), LOCATION_RETRY_MS);
    };
    timer = setTimeout(
      () => void checkDuePrompt(),
      Math.max(0, dueAt - Date.now()),
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [canSchedule, state.visit, dueAt, places, refreshPosition, radiusMeters, promptDelayMs, repromptMs]);

  const prompt = state.prompt;
  return {
    prompt:
      isActive && locationReady && atPlace?.id === prompt?.placeId
        ? prompt
        : null,
    atPlace,
    dismissPrompt: () => {
      if (prompt) dispatch({ type: "dismiss", prompt });
    },
  };
}
