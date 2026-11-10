import AsyncStorage from '@react-native-async-storage/async-storage';

import { submitPromptLog, type PromptLog } from './busynessApi';
import { getFirebaseAuth } from './firebaseAuth';

type QueuedLog = { userId: string; placeId: string; log: PromptLog };
const STORAGE_KEY = 'spotfinder:promptLogs:v1';
let writes: Promise<void> = Promise.resolve();
let uploads: Promise<void> = Promise.resolve();

async function readQueue(): Promise<QueuedLog[]> {
  const value = await AsyncStorage.getItem(STORAGE_KEY);
  if (!value) return [];
  const queue: unknown = JSON.parse(value);
  if (!Array.isArray(queue)) throw new Error('Invalid saved prompt log queue.');
  return queue as QueuedLog[];
}

function updateQueue(change: (queue: QueuedLog[]) => QueuedLog[]) {
  const next = writes.then(async () => {
    const queue = change(await readQueue());
    if (queue.length) await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(queue));
    else await AsyncStorage.removeItem(STORAGE_KEY);
  });
  writes = next.catch(() => {});
  return next;
}

export function flushPromptLogs(): Promise<void> {
  uploads = uploads.then(async () => {
    const uid = getFirebaseAuth().currentUser?.uid;
    if (!uid) return;
    await writes;
    const queue = await readQueue();
    for (const entry of queue.filter((item) => item.userId === uid)) {
      if (getFirebaseAuth().currentUser?.uid !== uid) return;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      try {
        await submitPromptLog(entry.placeId, entry.log, controller.signal);
        await updateQueue((current) => current.filter((item) => !(item.userId === entry.userId &&
          item.log.promptId === entry.log.promptId && item.log.endedAt === entry.log.endedAt)));
      } catch { return; }
      finally { clearTimeout(timer); }
    }
  }).catch((error) => { console.warn('Could not upload saved prompt logs.', error); });
  return uploads;
}

export async function queuePromptLog(userId: string, placeId: string, log: PromptLog) {
  await updateQueue((queue) => queue.some((item) => item.userId === userId && item.log.promptId === log.promptId && item.log.endedAt === log.endedAt)
    ? queue : [...queue, { userId, placeId, log }]);
  await flushPromptLogs();
}
