import AsyncStorage from "@react-native-async-storage/async-storage";

import type { PromptSchedule } from "./busynessPromptSchedule";

const storageKey = (userId: string) => `spotfinder:promptSchedule:v1:${userId}`;
let writes: Promise<void> = Promise.resolve();

export async function readPromptSchedule(userId: string): Promise<PromptSchedule | null> {
  await writes;
  const value = await AsyncStorage.getItem(storageKey(userId));
  return value ? JSON.parse(value) as PromptSchedule : null;
}

export function savePromptSchedule(userId: string, visit: PromptSchedule | null) {
  // Keep a slow save from overwriting a newer deadline or a sign-out cleanup.
  writes = writes.then(async () => {
    if (visit) await AsyncStorage.setItem(storageKey(userId), JSON.stringify(visit));
    else await AsyncStorage.removeItem(storageKey(userId));
  }).catch((error) => {
    console.warn("Could not save the busyness prompt schedule.", error);
  });
  return writes;
}
