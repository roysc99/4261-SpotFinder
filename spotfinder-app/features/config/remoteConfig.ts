import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { apiRequest } from '@/lib/api';
import { getFirebaseAuth } from '@/lib/firebaseAuth';

// Settings the ops dashboard can change without shipping a new build, including
// which A/B arm this user is in. The server decides the arm from the user's ID.
export type RemoteConfig = {
  promptsEnabled: boolean;
  promptTimeoutMs: number;
  promptDelayMs: number;
  repromptMs: number;
  atPlaceRadiusMeters: number;
  busynessExpirationMinutes: number;
  variants: Record<string, 'control' | 'treatment' | null>;
};

export const DEFAULT_CONFIG: RemoteConfig = {
  promptsEnabled: true,
  promptTimeoutMs: 10_000,
  promptDelayMs: 2 * 60_000,
  repromptMs: 60 * 60_000,
  atPlaceRadiusMeters: 100,
  busynessExpirationMinutes: 60,
  variants: {},
};

const REFRESH_MS = 2 * 60_000;
const storageKey = (uid: string) => `spotfinder:remoteConfig:v1:${uid}`;

let current: RemoteConfig = DEFAULT_CONFIG;
let currentUid: string | null = null;
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

const isCount = (value: unknown, min: number, max: number) =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;

function sanitize(value: Partial<RemoteConfig> | null | undefined): RemoteConfig {
  if (!value || typeof value !== 'object') return DEFAULT_CONFIG;
  return {
    promptsEnabled: typeof value.promptsEnabled === 'boolean' ? value.promptsEnabled : DEFAULT_CONFIG.promptsEnabled,
    // Bounds match what the prompt-log endpoint accepts.
    promptTimeoutMs: isCount(value.promptTimeoutMs, 1000, 600_000) ? value.promptTimeoutMs! : DEFAULT_CONFIG.promptTimeoutMs,
    promptDelayMs: isCount(value.promptDelayMs, 0, 24 * 3_600_000) ? value.promptDelayMs! : DEFAULT_CONFIG.promptDelayMs,
    repromptMs: isCount(value.repromptMs, 60_000, 7 * 24 * 3_600_000) ? value.repromptMs! : DEFAULT_CONFIG.repromptMs,
    atPlaceRadiusMeters: isCount(value.atPlaceRadiusMeters, 10, 5000) ? value.atPlaceRadiusMeters! : DEFAULT_CONFIG.atPlaceRadiusMeters,
    busynessExpirationMinutes: isCount(value.busynessExpirationMinutes, 1, 1440)
      ? value.busynessExpirationMinutes!
      : DEFAULT_CONFIG.busynessExpirationMinutes,
    variants: value.variants && typeof value.variants === 'object' ? value.variants : {},
  };
}

function publish(next: RemoteConfig) {
  if (JSON.stringify(next) === JSON.stringify(current)) return;
  current = next;
  listeners.forEach((listener) => listener());
}

export function refreshRemoteConfig(): Promise<void> {
  const uid = getFirebaseAuth().currentUser?.uid;
  if (!uid) return Promise.resolve();
  if (inflight) return inflight;
  inflight = (async () => {
    if (currentUid !== uid) {
      // Another account's A/B arm must not carry over; start from this user's cached copy.
      currentUid = uid;
      let cached = DEFAULT_CONFIG;
      try {
        const saved = await AsyncStorage.getItem(storageKey(uid));
        if (saved) cached = sanitize(JSON.parse(saved));
      } catch {
        // A missing or unreadable cache just means defaults until the server answers.
      }
      publish(cached);
    }
    try {
      const next = sanitize(await apiRequest<RemoteConfig>('/config'));
      if (getFirebaseAuth().currentUser?.uid !== uid) return;
      publish(next);
      await AsyncStorage.setItem(storageKey(uid), JSON.stringify(next)).catch(() => {});
    } catch (error) {
      console.warn('Could not refresh app settings; keeping the last known values.', error);
    }
  })().finally(() => {
    inflight = null;
  });
  return inflight;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Current remote settings; refreshes on mount, on return to foreground, and every few minutes. */
export function useRemoteConfig(): RemoteConfig {
  const config = useSyncExternalStore(subscribe, () => current);
  useEffect(() => {
    void refreshRemoteConfig();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void refreshRemoteConfig();
    }, REFRESH_MS);
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') void refreshRemoteConfig();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);
  return config;
}
