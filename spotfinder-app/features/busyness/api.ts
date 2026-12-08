import { apiRequest } from '@/lib/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getFirebaseAuth } from '@/lib/firebaseAuth';

export type Busyness="PLENTY"|"FEW"|"FULL";

type BusynessStatus={
  level: 'plenty'|'few'|'full'|'unknown';
  reportCount: number;
  latestReportAt: string|null;
};

export type BusynessSummary={
  placeId: string;
  live: BusynessStatus;
  historical: BusynessStatus;
};
export type PromptOutcome='plenty'|'few'|'full'|'not_now'|'ignored'|'timed_out';
export type PromptLog={
  promptId: string;
  outcome: PromptOutcome;
  shownAt: string;
  endedAt: string;
  elapsedMs: number;
  timeoutMs: number;
  timeZone: string;
};

export function fetchBusyness(placeId: string,signal?: AbortSignal) {
  const timeZone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
  return apiRequest<BusynessSummary>(`/places/${encodeURIComponent(placeId)}/getBusyness?timeZone=${encodeURIComponent(timeZone)}`,{ signal });
}

const reportListeners=new Set<() => void>();

export function onBusynessReportSubmitted(listener: () => void) {
  reportListeners.add(listener);
  return () => { reportListeners.delete(listener); };
}

export async function submitBusynessReport(placeId: string,level: Busyness,placeName: string) {
  const result=await apiRequest(`/places/${encodeURIComponent(placeId)}/submitBusynessReport`,{
    method: 'POST',body: JSON.stringify({ level: level.toLowerCase(),placeName }),
  });
  reportListeners.forEach((listener) => listener());
  return result;
}

type QueuedLog={ userId: string; placeId: string; log: PromptLog };
const STORAGE_KEY='spotfinder:promptLogs:v1';
let writes: Promise<void>=Promise.resolve();
let uploads: Promise<void>=Promise.resolve();

async function readQueue(): Promise<QueuedLog[]> {
  const value=await AsyncStorage.getItem(STORAGE_KEY);
  return value? JSON.parse(value) as QueuedLog[]:[];
}

function updateQueue(change: (queue: QueuedLog[]) => QueuedLog[]) {
  const next=writes.then(async () => {
    const queue=change(await readQueue());
    if(queue.length) await AsyncStorage.setItem(STORAGE_KEY,JSON.stringify(queue));
    else await AsyncStorage.removeItem(STORAGE_KEY);
  });
  writes=next.catch(() => { });
  return next;
}

export function flushPromptLogs(): Promise<void> {
  uploads=uploads.then(async () => {
    const uid=getFirebaseAuth().currentUser?.uid;
    if(!uid) return;
    await writes;
    const queue=await readQueue();
    for(const entry of queue.filter((item) => item.userId===uid)) {
      if(getFirebaseAuth().currentUser?.uid!==uid) return;
      const controller=new AbortController();
      const timer=setTimeout(() => controller.abort(),10000);
      try {
        await apiRequest(`/places/${encodeURIComponent(entry.placeId)}/promptLogs`,{
          method: 'POST',body: JSON.stringify(entry.log),signal: controller.signal,
        });
        await updateQueue((current) => current.filter((item) => !(item.userId===entry.userId&&
          item.log.promptId===entry.log.promptId&&item.log.endedAt===entry.log.endedAt)));
      } catch { return; }
      finally { clearTimeout(timer); }
    }
  }).catch((error) => { console.warn('Could not upload saved prompt logs.',error); });
  return uploads;
}

export async function queuePromptLog(userId: string,placeId: string,log: PromptLog) {
  await updateQueue((queue) => queue.some((item) => item.userId===userId&&item.log.promptId===log.promptId&&item.log.endedAt===log.endedAt)
    ? queue:[...queue,{ userId,placeId,log }]);
  await flushPromptLogs();
}
