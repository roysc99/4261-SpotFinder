"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityFeed, type FeedItem } from "./ActivityFeed";
import { CapacityBoard } from "./CapacityBoard";
import { Experiments } from "./Experiments";
import { FlagsPanel } from "./FlagsPanel";
import { Performance } from "./Performance";
import { PromptTelemetry } from "./PromptTelemetry";
import { opsFetch } from "@/lib/api";
import { ago, millis, pct, seconds } from "@/lib/format";
import { summarizePrompts } from "@/lib/stats";
import type { Capacity, FlagsMeta, Metrics, OpsEvent, Prompts } from "@/lib/types";
import { useOpsStream } from "@/lib/useOpsStream";

const FEED_LIMIT = 150;

type Loader<T> = { data: T | null; error: string | null };

function useResource<T>(path: string) {
  const [state, setState] = useState<Loader<T>>({ data: null, error: null });
  const latest = useRef(0);
  const load = useCallback(async () => {
    const request = ++latest.current;
    try {
      const data = await opsFetch<T>(path);
      if (request === latest.current) setState({ data, error: null });
    } catch (e) {
      if (request === latest.current) {
        setState((s) => ({ ...s, error: e instanceof Error ? e.message : "Request failed." }));
      }
    }
  }, [path]);
  useEffect(() => {
    void load();
  }, [load]);
  return [state, load, setState] as const;
}

function useDebounced(fn: () => void, ms: number) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef(fn);
  useEffect(() => {
    latest.current = fn;
  }, [fn]);
  useEffect(() => () => clearTimeout(timer.current), []);
  return useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => latest.current(), ms);
  }, [ms]);
}

export function Dashboard() {
  const [days, setDays] = useState(7);
  const [minutes, setMinutes] = useState(60);
  const [capacity, loadCapacity] = useResource<Capacity>("capacity");
  const [prompts, loadPrompts, setPrompts] = useResource<Prompts>(`prompts?days=${days}`);
  const [metrics, loadMetrics] = useResource<Metrics>(`metrics?minutes=${minutes}`);
  const [flags, loadFlags, setFlags] = useResource<FlagsMeta>("flags");
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [flashes, setFlashes] = useState<Record<string, number>>({});
  const [lastEventAt, setLastEventAt] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const reloadCapacity = useDebounced(loadCapacity, 800);
  const reloadMetrics = useDebounced(loadMetrics, 2500);
  const placeNames = useMemo(
    () => Object.fromEntries((capacity.data?.places ?? []).map((p) => [p.placeId, p.placeName])),
    [capacity.data],
  );
  const placeNamesRef = useRef(placeNames);
  useEffect(() => {
    placeNamesRef.current = placeNames;
  }, [placeNames]);

  // Clock for "x min ago" labels plus periodic refresh so stale reports age out of the live window.
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 5_000);
    const capacityTimer = setInterval(() => void loadCapacity(), 60_000);
    const metricsTimer = setInterval(() => void loadMetrics(), 30_000);
    return () => {
      clearInterval(tick);
      clearInterval(capacityTimer);
      clearInterval(metricsTimer);
    };
  }, [loadCapacity, loadMetrics]);

  const onEvent = useCallback(
    (event: OpsEvent) => {
      if (event.type === "hello") {
        void loadCapacity();
        void loadPrompts();
        void loadMetrics();
        void loadFlags();
        return;
      }
      setLastEventAt(event.at);
      const key = `${event.type}:${"id" in event ? event.id : ""}:${event.at}:${Math.random()}`;
      const placeName =
        event.type === "prompt" ? placeNamesRef.current[event.placeId] ?? event.placeId : undefined;
      setFeed((items) => [{ ...event, key, placeName } as FeedItem, ...items].slice(0, FEED_LIMIT));

      switch (event.type) {
        case "report":
          setFlashes((f) => ({ ...f, [event.placeId]: Date.now() }));
          setNow(Date.now());
          reloadCapacity();
          break;
        case "prompt":
          setPrompts((state) => {
            if (!state.data || state.data.rows.some((row) => row.id === event.id)) return state;
            const { type: _type, at: _at, ...row } = event;
            return {
              ...state,
              data: { ...state.data, rows: [{ ...row, placeName: placeName ?? row.placeId }, ...state.data.rows] },
            };
          });
          break;
        case "flags":
          void loadFlags();
          void loadCapacity();
          break;
        case "request":
          reloadMetrics();
          break;
      }
    },
    [loadCapacity, loadFlags, loadMetrics, loadPrompts, reloadCapacity, reloadMetrics, setPrompts],
  );
  const status = useOpsStream(onEvent);

  // After a range switch the previous range's data is still in state; treat it as loading
  // rather than showing it under the new range's label.
  const promptsData = prompts.data?.days === days ? prompts.data : null;
  const metricsData = metrics.data?.windowMinutes === minutes ? metrics.data : null;
  const summary = useMemo(() => summarizePrompts(promptsData?.rows ?? []), [promptsData]);
  const reportsLastHour = useMemo(
    () =>
      (capacity.data?.places ?? []).reduce(
        (sum, p) => sum + p.reports.filter((r) => now - Date.parse(r.at) <= 3_600_000).length,
        0,
      ),
    [capacity.data, now],
  );
  const livePlaces = (capacity.data?.places ?? []).filter(
    (p) => p.live[String(capacity.data?.defaultWindow ?? 60)]?.level !== "unknown",
  ).length;
  const totals = metricsData?.totals;
  const rangeLabel = days === 1 ? "last 24 h" : `last ${days} days`;

  return (
    <main className="shell">
      <header className="topbar">
        <div>
          <h1>SpotFinder Ops</h1>
          <div className="topbar-sub">Seat capacity, prompt usability, API health and rollout controls</div>
        </div>
        <div className="status" role="status">
          <span className={`dot ${status === "live" ? "live" : status === "reconnecting" ? "down" : ""}`} />
          {status === "live" ? "Live" : status === "reconnecting" ? "Reconnecting… (API may be waking up)" : "Connecting…"}
          {lastEventAt && <span>· last event {ago(lastEventAt, now)}</span>}
        </div>
      </header>

      <div className="tiles">
        <Tile
          label="Seat reports, last hour"
          loading={!capacity.data && !capacity.error}
          value={String(reportsLastHour)}
          note={`${livePlaces} places with live data`}
        />
        <Tile
          label={`Prompts shown, ${rangeLabel}`}
          loading={!promptsData && !prompts.error}
          value={String(summary.shown)}
          note={`${summary.users} people`}
        />
        <Tile
          label="Prompt answer rate"
          loading={!promptsData && !prompts.error}
          value={pct(summary.answerRate)}
          note={`${summary.notNow} not now · ${summary.ignored + summary.timedOut} ignored`}
        />
        <Tile
          label="Median time to answer"
          loading={!promptsData && !prompts.error}
          value={seconds(summary.medianResponseMs)}
          note="from card shown to tap"
        />
        <Tile
          loading={!metricsData && !metrics.error}
          label={`API p95 latency, ${minutes === 60 ? "1 h" : minutes === 360 ? "6 h" : "24 h"}`}
          value={millis(totals?.p95 ?? null)}
          note={`${totals?.count ?? 0} requests · p50 ${millis(totals?.p50 ?? null)}`}
        />
        <Tile
          label="API server error rate"
          loading={!metricsData && !metrics.error}
          value={pct(totals && totals.count ? totals.serverErrors / totals.count : null, 1)}
          note={`${totals?.serverErrors ?? 0} 5xx · ${totals?.clientErrors ?? 0} 4xx`}
        />
      </div>

      <div className="grid">
        <div className="stack">
          <CapacityBoard capacity={capacity.data} error={capacity.error} flashes={flashes} now={now} />
          <PromptTelemetry prompts={promptsData} error={prompts.error} days={days} setDays={setDays} now={now} />
          <Experiments prompts={promptsData} flags={flags.data?.flags ?? null} />
          <Performance metrics={metricsData} error={metrics.error} minutes={minutes} setMinutes={setMinutes} />
        </div>
        <div className="stack">
          <ActivityFeed items={feed} />
          <FlagsPanel
            meta={flags.data}
            error={flags.error}
            onSaved={(meta) => {
              setFlags({ data: meta, error: null });
              void loadCapacity();
            }}
          />
        </div>
      </div>
    </main>
  );
}

function Tile({ label, value, note, loading }: { label: string; value: string; note?: string; loading?: boolean }) {
  // Until data arrives show a placeholder, not a "0" that reads as real zero activity.
  return (
    <div className="tile" aria-busy={loading || undefined}>
      <div className="tile-label">{label}</div>
      {loading ? (
        <>
          <div className="skeleton skeleton-value" />
          <div className="skeleton skeleton-note" />
        </>
      ) : (
        <>
          <div className="tile-value">{value}</div>
          {note && <div className="tile-note">{note}</div>}
        </>
      )}
    </div>
  );
}
