"use client";

import { useMemo } from "react";
import { ColumnChart, type Column, type Series } from "./charts/ColumnChart";
import { SkeletonRows } from "./Skeleton";
import { ago, pct, seconds } from "@/lib/format";
import { isAnswer, summarizePrompts } from "@/lib/stats";
import type { PromptRow, Prompts } from "@/lib/types";

const OUTCOME_SERIES: Series[] = [
  { key: "answered", label: "Answered", color: "var(--series-1)" },
  { key: "not_now", label: "Not now", color: "var(--series-2)" },
  { key: "ignored", label: "Dismissed / left", color: "var(--series-3)" },
  { key: "timed_out", label: "Timed out", color: "var(--series-4)" },
];
const bucketOf = (row: PromptRow) => (isAnswer(row.outcome) ? "answered" : row.outcome);

function outcomeColumns(rows: PromptRow[], days: number, now: number): Column[] {
  const hourly = days === 1;
  const step = hourly ? 3_600_000 : 86_400_000;
  const count = hourly ? 24 : days;
  const end = new Date(now);
  if (hourly) end.setMinutes(0, 0, 0);
  else end.setHours(0, 0, 0, 0);
  const start = end.getTime() - (count - 1) * step;
  const columns: Column[] = Array.from({ length: count }, (_, i) => {
    const t = new Date(start + i * step);
    return {
      label: hourly
        ? t.toLocaleTimeString([], { hour: "numeric" })
        : t.toLocaleDateString([], { month: "short", day: "numeric" }),
      tooltipTitle: hourly
        ? t.toLocaleString([], { weekday: "short", hour: "numeric" })
        : t.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }),
      values: {},
    };
  });
  for (const row of rows) {
    if (!row.shownAt) continue;
    const t = new Date(row.shownAt);
    if (hourly) t.setMinutes(0, 0, 0);
    else t.setHours(0, 0, 0, 0);
    // Round handles DST days that are 23 or 25 hours long.
    const index = Math.round((t.getTime() - start) / step);
    const column = columns[index];
    if (!column) continue;
    const key = bucketOf(row);
    column.values[key] = (column.values[key] ?? 0) + 1;
  }
  return columns;
}

function responseColumns(rows: PromptRow[]): Column[] {
  const edges = [0, 1, 2, 3, 4, 5, 6, 8, 10, 15];
  const columns: Column[] = edges.map((edge, i) => {
    const next = edges[i + 1];
    return {
      label: next ? `${edge}–${next}s` : `${edge}s+`,
      tooltipTitle: next ? `Answered in ${edge}–${next} s` : `Answered after ${edge} s or more`,
      values: { n: 0 },
    };
  });
  for (const row of rows) {
    if (!isAnswer(row.outcome) || row.responseTimeMs == null) continue;
    const s = row.responseTimeMs / 1000;
    let index = edges.findIndex((edge, i) => s >= edge && (edges[i + 1] === undefined || s < edges[i + 1]));
    if (index < 0) index = 0;
    columns[index].values.n += 1;
  }
  return columns;
}

export function PromptTelemetry({
  prompts,
  error,
  days,
  setDays,
  now,
}: {
  prompts: Prompts | null;
  error: string | null;
  days: number;
  setDays: (days: number) => void;
  now: number;
}) {
  const rows = useMemo(() => prompts?.rows ?? [], [prompts]);
  const outcomes = useMemo(() => outcomeColumns(rows, days, now), [rows, days, now]);
  const responses = useMemo(() => responseColumns(rows), [rows]);
  const byPlace = useMemo(() => {
    const groups = new Map<string, PromptRow[]>();
    for (const row of rows) {
      if (!groups.has(row.placeId)) groups.set(row.placeId, []);
      groups.get(row.placeId)!.push(row);
    }
    return [...groups.entries()]
      .map(([placeId, group]) => ({ placeId, name: group[0].placeName, ...summarizePrompts(group) }))
      .sort((a, b) => b.shown - a.shown);
  }, [rows]);

  const empty = !!prompts && rows.length === 0;
  const lastAt = prompts?.lastPromptAt ? Date.parse(prompts.lastPromptAt) : null;
  // Smallest range that would include the most recent prompt, so the button lands on real data.
  const rangeWithData =
    prompts?.lastPromptAt === undefined
      ? [7, 30].find((d) => d > days) ?? null // older backend: just offer the next longer range
      : lastAt == null
        ? null
        : [7, 30].find((d) => d > days && now - lastAt <= d * 86_400_000) ?? null;
  const rangeName = (d: number) => (d === 1 ? "24 hours" : `${d} days`);

  return (
    <section className="card" aria-labelledby="prompts-title">
      <div className="card-head">
        <div>
          <h2 id="prompts-title">Seating prompt telemetry</h2>
          <div className="card-sub">
            What people do when the “How much seating is available?” card appears
            {prompts?.truncated && " · showing the most recent 5,000 prompts"}
          </div>
        </div>
        <div className="seg" role="group" aria-label="Time range">
          {[1, 7, 30].map((d) => (
            <button key={d} aria-pressed={days === d} onClick={() => setDays(d)}>
              {d === 1 ? "24 h" : `${d} days`}
            </button>
          ))}
        </div>
      </div>
      {error && <div className="error">{error}</div>}
      {empty ? (
        <div className="empty-panel" role="status">
          <strong>No prompts in the last {rangeName(days)}</strong>
          <span className="muted">
            {prompts!.lastPromptAt === undefined
              ? "Try a longer range."
              : lastAt == null
              ? "No seating prompts have been logged yet."
              : `The most recent one was shown ${ago(prompts!.lastPromptAt, now)}, on ${new Date(lastAt).toLocaleString([], {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}.`}
          </span>
          {rangeWithData && (
            <button className="btn" onClick={() => setDays(rangeWithData)}>
              Show last {rangeName(rangeWithData)}
            </button>
          )}
        </div>
      ) : (
      <>
      <div className="split">
        <div>
          <h3>Prompt outcomes {days === 1 ? "by hour" : "by day"}</h3>
          <div className="legend">
            {OUTCOME_SERIES.map((s) => (
              <span key={s.key}>
                <span className="swatch" style={{ background: s.color }} />
                {s.label}
              </span>
            ))}
          </div>
          <ColumnChart
            data={outcomes}
            series={OUTCOME_SERIES}
            ariaLabel="Stacked prompt outcomes over time"
            loading={!prompts && !error}
            format={(v) => `${Math.round(v)}`}
          />
        </div>
        <div>
          <h3>Time to answer</h3>
          <div className="legend">
            <span>Answered prompts only, by seconds from card shown to tap</span>
          </div>
          <ColumnChart
            data={responses}
            series={[{ key: "n", label: "Answers", color: "var(--series-1)" }]}
            ariaLabel="Distribution of prompt response times"
            loading={!prompts && !error}
            format={(v) => `${Math.round(v)}`}
          />
        </div>
      </div>
      <h3 style={{ marginTop: 14 }}>By place</h3>
      {!prompts ? (
        error ? null : <SkeletonRows />
      ) : (
        <div className="table-wrap scroll-box">
          <table>
            <thead>
              <tr>
                <th>Place</th>
                <th className="num">Shown</th>
                <th className="num">Answer rate</th>
                <th className="num">Not now</th>
                <th className="num">Dismissed</th>
                <th className="num">Timed out</th>
                <th className="num">Median answer time</th>
              </tr>
            </thead>
            <tbody>
              {byPlace.map((place) => (
                <tr key={place.placeId}>
                  <td>{place.name}</td>
                  <td className="num">{place.shown}</td>
                  <td className="num">{pct(place.answerRate)}</td>
                  <td className="num">{place.notNow}</td>
                  <td className="num">{place.ignored}</td>
                  <td className="num">{place.timedOut}</td>
                  <td className="num">{seconds(place.medianResponseMs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      </>
      )}
    </section>
  );
}
