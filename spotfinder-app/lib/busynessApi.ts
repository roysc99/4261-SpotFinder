import type { Busyness } from '@/components/BusynessPrompt';
import { apiRequest } from './api';

export type BusynessStatus = {
  level: 'plenty' | 'few' | 'full' | 'unknown';
  reportCount: number;
  latestReportAt: string | null;
};

export type BusynessSummary = {
  placeId: string;
  live: BusynessStatus;
  historical: BusynessStatus;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isBusynessStatus(value: unknown): value is BusynessStatus {
  if (!isRecord(value)) return false;
  const { level, reportCount, latestReportAt } = value;
  if (level === 'unknown') {
    return reportCount === 0 && latestReportAt === null;
  }
  return (level === 'plenty' || level === 'few' || level === 'full') &&
    typeof reportCount === 'number' && Number.isSafeInteger(reportCount) && reportCount > 0 &&
    typeof latestReportAt === 'string' && Number.isFinite(Date.parse(latestReportAt));
}

export async function fetchBusyness(placeId: string, signal?: AbortSignal): Promise<BusynessSummary> {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const response = await apiRequest<unknown>(`/places/${encodeURIComponent(placeId)}/getBusyness?timeZone=${encodeURIComponent(timeZone)}`, { signal });
  if (!isRecord(response) || response.placeId !== placeId ||
      !isBusynessStatus(response.live) || !isBusynessStatus(response.historical)) {
    throw new Error('Invalid seating availability response: expected a placeId and complete live and historical statuses.');
  }
  return {
    placeId: response.placeId,
    live: response.live,
    historical: response.historical,
  };
}

export function submitBusynessReport(placeId: string, level: Busyness, placeName: string) {
  return apiRequest(`/places/${encodeURIComponent(placeId)}/submitBusynessReport`, {
    method: 'POST', body: JSON.stringify({ level: level.toLowerCase(), placeName }),
  });
}
