import { performance } from "node:perf_hooks";
import { anonymize, emitOpsEvent } from "./events.js";

const MAX_SAMPLES = 20_000;
const MAX_WINDOW_MINUTES = 24 * 60;

export function routeLabel(path) {
  return (
    path
      .split("?")[0]
      .split("/")
      .map((segment) =>
        (/^[A-Za-z0-9_-]{16,}$/.test(segment) && /\d/.test(segment)) ||
        /^[A-Za-z0-9_-]{28,}$/.test(segment) ||
        /^\d+$/.test(segment)
          ? ":id"
          : segment,
      )
      .join("/") || "/"
  );
}

function percentile(sorted, p) {
  if (sorted.length === 0) return null;
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Math.round(sorted[Math.max(0, index)]);
}

function stats(samples) {
  const durations = samples.map((sample) => sample.ms).sort((a, b) => a - b);
  return {
    count: samples.length,
    serverErrors: samples.filter((sample) => sample.status >= 500).length,
    clientErrors: samples.filter((sample) => sample.status >= 400 && sample.status < 500).length,
    p50: percentile(durations, 50),
    p95: percentile(durations, 95),
  };
}

export function createRequestMetrics({ now = Date.now } = {}) {
  const samples = [];
  const startedAt = now();

  function middleware(req, res, next) {
    if (req.method === "OPTIONS" || req.path.startsWith("/api/ops")) return next();
    const start = performance.now();
    res.on("finish", () => {
      const sample = {
        t: now(),
        method: req.method,
        route: routeLabel(req.originalUrl || req.url),
        status: res.statusCode,
        ms: Math.round((performance.now() - start) * 10) / 10,
      };
      samples.push(sample);
      if (samples.length > MAX_SAMPLES) samples.splice(0, samples.length - MAX_SAMPLES);
      emitOpsEvent("request", { ...sample, user: anonymize(req.user?.uid) });
    });
    next();
  }

  function summary(minutes = 60) {
    const window = Math.min(Math.max(1, Math.floor(minutes) || 60), MAX_WINDOW_MINUTES);
    const end = now();
    const bucketMs = window <= 120 ? 60_000 : window <= 720 ? 5 * 60_000 : 15 * 60_000;
    const since = end - window * 60_000;
    const recent = samples.filter((sample) => sample.t >= since);

    const buckets = [];
    const firstBucket = Math.floor(since / bucketMs) * bucketMs;
    for (let t = firstBucket; t <= end; t += bucketMs) buckets.push({ t, samples: [] });
    for (const sample of recent) {
      const index = Math.floor((sample.t - firstBucket) / bucketMs);
      buckets[index]?.samples.push(sample);
    }

    const byRoute = new Map();
    for (const sample of recent) {
      const key = `${sample.method} ${sample.route}`;
      if (!byRoute.has(key)) byRoute.set(key, []);
      byRoute.get(key).push(sample);
    }

    return {
      windowMinutes: window,
      bucketMs,
      trackingSince: new Date(startedAt).toISOString(),
      totals: stats(recent),
      series: buckets.map(({ t, samples: bucket }) => ({ t: new Date(t).toISOString(), ...stats(bucket) })),
      routes: [...byRoute.entries()]
        .map(([route, routeSamples]) => ({ route, ...stats(routeSamples) }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 30),
    };
  }

  return { middleware, summary };
}

export const requestMetrics = createRequestMetrics();
