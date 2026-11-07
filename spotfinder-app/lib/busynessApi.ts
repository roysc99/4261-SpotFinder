import type { Busyness } from '@/components/BusynessPrompt';
import { apiRequest } from './api';

export type BusynessSummary = {
  placeId: string;
  level: 'quiet' | 'moderate' | 'busy' | 'unknown';
  reportCount: number;
  latestReportAt: string | null;
};

export function fetchBusyness(placeId: string, signal?: AbortSignal) {
  return apiRequest<BusynessSummary>(`/places/${encodeURIComponent(placeId)}/getBusyness`, { signal });
}

export function submitBusynessReport(placeId: string, level: Busyness) {
  return apiRequest(`/places/${encodeURIComponent(placeId)}/submitBusynessReport`, {
    method: 'POST', body: JSON.stringify({ level: level.toLowerCase() }),
  });
}
