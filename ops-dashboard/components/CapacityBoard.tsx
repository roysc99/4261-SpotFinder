"use client";

import { ago, levelLabel } from "@/lib/format";
import type { Capacity, Level } from "@/lib/types";

const ICON: Record<Level, string> = { plenty: "✓", few: "!", full: "×", unknown: "–" };
const DOT: Record<string, string> = { plenty: "var(--good)", few: "var(--warning)", full: "var(--critical)" };

export function LevelPill({ level }: { level: Level }) {
  return (
    <span className={`pill ${level}`}>
      <span className="icon" aria-hidden>
        {ICON[level]}
      </span>
      {levelLabel[level]}
    </span>
  );
}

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
  const main = String(capacity?.defaultWindow ?? 60);
  const otherWindows = capacity?.windows.filter((w) => String(w) !== main) ?? [];
  const lookbackMs = (capacity?.lookbackMinutes ?? 180) * 60_000;
  const places = [...(capacity?.places ?? [])].sort((a, b) => {
    const latest = (p: typeof a) => (p.reports[0] ? Date.parse(p.reports[0].at) : 0);
    return latest(b) - latest(a) || a.placeName.localeCompare(b.placeName);
  });
  const liveCount = places.filter((p) => p.live[main]?.level !== "unknown").length;

  return (
    <section className="card" aria-labelledby="capacity-title">
      <div className="card-head">
        <div>
          <h2 id="capacity-title">Live seat capacity</h2>
          <div className="card-sub">
            {capacity
              ? `${liveCount} of ${places.length} cafes have reports in the last ${main} min · dots show the last ${
                  capacity.lookbackMinutes / 60
                } h of reports, shaded band is the live window`
              : "Loading…"}
          </div>
        </div>
        <div className="legend" aria-hidden>
          <span><span className="swatch" style={{ background: "var(--good)" }} />Plenty</span>
          <span><span className="swatch" style={{ background: "var(--warning)" }} />Few</span>
          <span><span className="swatch" style={{ background: "var(--critical)" }} />Full</span>
        </div>
      </div>
      {error && <div className="error">{error}</div>}
      {capacity && places.length === 0 && <div className="empty">No cafes have been reported on yet.</div>}
      <div className="cafes">
        {places.map((place) => {
          const live = place.live[main];
          const flashing = (flashes[place.placeId] ?? 0) > now - 2500;
          return (
            <article key={place.placeId} className={`cafe${flashing ? " flash" : ""}`}>
              <div className="cafe-name" title={place.placeName}>
                {place.placeName}
              </div>
              <LevelPill level={live?.level ?? "unknown"} />
              <div
                className="timeline"
                title={`Reports in the last ${capacity!.lookbackMinutes / 60} hours`}
                aria-label={`${place.reports.length} reports in the last ${capacity!.lookbackMinutes / 60} hours`}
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
              <div className="cafe-meta">
                <span>
                  {live?.reportCount ?? 0} live report{live?.reportCount === 1 ? "" : "s"}
                </span>
                <span>last {ago(place.reports[0]?.at ?? null, now)}</span>
              </div>
              {otherWindows.length > 0 && (
                <div className="arm-compare">
                  {otherWindows.map((w) => (
                    <span key={w}>
                      Treatment ({w} min window): <strong>{levelLabel[place.live[String(w)]?.level ?? "unknown"]}</strong>
                    </span>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
