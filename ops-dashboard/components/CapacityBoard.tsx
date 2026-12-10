"use client";

import { useMemo, useState } from "react";
import { ago, levelLabel } from "@/lib/format";
import type { Capacity, CapacityPlace, Level } from "@/lib/types";
import { LevelIcon } from "./LevelIcon";
import { SkeletonRows } from "./Skeleton";

const DOT: Record<string, string> = { plenty: "var(--good)", few: "var(--warning)", full: "var(--critical)" };
const LEVEL_ORDER: Record<Level, number> = { full: 0, few: 1, plenty: 2, unknown: 3 };

type Sort = "recent" | "busiest" | "name";

export function LevelPill({ level }: { level: Level }) {
  return (
    <span className={`pill ${level}`}>
      <LevelIcon level={level} />
      {levelLabel[level]}
    </span>
  );
}

const latestAt = (place: CapacityPlace) => (place.reports[0] ? Date.parse(place.reports[0].at) : 0);

export function CapacityBoard({
  capacity,
  error,
  flashes,
  now,
}: {
  capacity: Capacity | null;
  error: string | null;
  flashes: Record<string, number>;
  now: number;
}) {
  const [query, setQuery] = useState("");
  const [liveOnly, setLiveOnly] = useState(false);
  const [sort, setSort] = useState<Sort>("recent");

  const main = String(capacity?.defaultWindow ?? 60);
  const otherWindows = capacity?.windows.filter((w) => String(w) !== main) ?? [];
  const lookbackMinutes = capacity?.lookbackMinutes ?? 180;
  const lookbackMs = lookbackMinutes * 60_000;
  const all = capacity?.places ?? [];
  const liveCount = all.filter((p) => p.live[main]?.level !== "unknown").length;

  const places = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const level = (p: CapacityPlace) => p.live[main]?.level ?? "unknown";
    return all
      .filter((p) => !needle || p.placeName.toLowerCase().includes(needle))
      .filter((p) => !liveOnly || level(p) !== "unknown")
      .sort((a, b) => {
        if (sort === "name") return a.placeName.localeCompare(b.placeName);
        if (sort === "busiest") {
          return LEVEL_ORDER[level(a)] - LEVEL_ORDER[level(b)] || latestAt(b) - latestAt(a);
        }
        return latestAt(b) - latestAt(a) || a.placeName.localeCompare(b.placeName);
      });
  }, [all, query, liveOnly, sort, main]);

  return (
    <section className="card" aria-labelledby="capacity-title">
      <div className="card-head">
        <div>
          <h2 id="capacity-title">Live seat capacity</h2>
          <div className="card-sub">
            {capacity
              ? `${liveCount} of ${all.length} places have reports in the last ${main} min`
              : "Loading…"}
          </div>
        </div>
        <div className="legend" aria-hidden>
          <span><span className="swatch" style={{ background: "var(--good)" }} />Plenty</span>
          <span><span className="swatch" style={{ background: "var(--warning)" }} />Few</span>
          <span><span className="swatch" style={{ background: "var(--critical)" }} />Full</span>
        </div>
      </div>

      <div className="toolbar">
        <input
          type="search"
          className="search"
          placeholder="Search places"
          aria-label="Search places"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <label className="toggle">
          <input type="checkbox" checked={liveOnly} onChange={(e) => setLiveOnly(e.target.checked)} />
          Live data only
        </label>
        <div className="seg" role="group" aria-label="Sort places">
          {(
            [
              ["recent", "Recent"],
              ["busiest", "Busiest"],
              ["name", "A–Z"],
            ] as const
          ).map(([value, label]) => (
            <button key={value} aria-pressed={sort === value} onClick={() => setSort(value)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="error">{error}</div>}
      {!capacity && !error && <SkeletonRows rows={6} />}
      {capacity && all.length === 0 && <div className="empty">No places have been reported on yet.</div>}
      {capacity && all.length > 0 && places.length === 0 && <div className="empty">No places match.</div>}

      {places.length > 0 && (
        <div className="scroll-box" role="region" aria-label="Places" tabIndex={0}>
          <table className="places">
            <thead>
              <tr>
                <th>Place</th>
                <th>Live level</th>
                <th title="Each dot is a report; the shaded band is the live window">
                  Last {lookbackMinutes / 60} h of reports
                </th>
                <th className="num">Live reports</th>
                <th className="num">Last report</th>
              </tr>
            </thead>
            <tbody>
              {places.map((place) => {
                const live = place.live[main];
                const flashing = (flashes[place.placeId] ?? 0) > now - 2500;
                return (
                  <tr key={place.placeId} className={flashing ? "flash" : undefined}>
                    <td className="place-name" title={place.placeName}>
                      {place.placeName}
                    </td>
                    <td>
                      <LevelPill level={live?.level ?? "unknown"} />
                      {otherWindows.map((w) => (
                        <div key={w} className="arm-compare">
                          Treatment ({w} min): {levelLabel[place.live[String(w)]?.level ?? "unknown"]}
                        </div>
                      ))}
                    </td>
                    <td className="timeline-cell">
                      <div
                        className="timeline"
                        aria-label={`${place.reports.length} reports in the last ${lookbackMinutes / 60} hours`}
                      >
                        <div className="window" style={{ width: `${(Number(main) * 60_000 * 100) / lookbackMs}%` }} />
                        {place.reports.map((report, i) => {
                          const age = now - Date.parse(report.at);
                          if (age > lookbackMs || age < 0) return null;
                          return (
                            <span
                              key={i}
                              title={`${report.level} · ${ago(report.at, now)}`}
                              style={{ left: `${100 - (age / lookbackMs) * 100}%`, background: DOT[report.level] }}
                            />
                          );
                        })}
                      </div>
                    </td>
                    <td className="num">{live?.reportCount ?? 0}</td>
                    <td className="num muted">{ago(place.reports[0]?.at ?? null, now)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {capacity && all.length > 0 && (
        <div className="card-sub" style={{ marginTop: 6 }}>
          Showing {places.length} of {all.length}
        </div>
      )}
    </section>
  );
}
