"use client";

import { ColumnChart } from "./charts/ColumnChart";
import { LineChart } from "./charts/LineChart";
import { SkeletonRows } from "./Skeleton";
import { millis, pct } from "@/lib/format";
import type { Metrics } from "@/lib/types";

export function Performance({
  metrics,
  error,
  minutes,
  setMinutes,
}: {
  metrics: Metrics | null;
  error: string | null;
  minutes: number;
  setMinutes: (minutes: number) => void;
}) {
  const series = metrics?.series ?? [];
  const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const bucketLabel = metrics ? `${metrics.bucketMs / 60_000}-min` : "";

  return (
    <section className="card" aria-labelledby="perf-title">
      <div className="card-head">
        <div>
          <h2 id="perf-title">API performance</h2>
          <div className="card-sub">
            Measured inside the Express server
            {metrics && ` since ${new Date(metrics.trackingSince).toLocaleString()} (resets when Render restarts)`}
          </div>
        </div>
        <div className="seg" role="group" aria-label="Time range">
          {[60, 360, 1440].map((m) => (
            <button key={m} aria-pressed={minutes === m} onClick={() => setMinutes(m)}>
              {m === 60 ? "1 h" : m === 360 ? "6 h" : "24 h"}
            </button>
          ))}
        </div>
      </div>
      {error && <div className="error">{error}</div>}
      <div className="split">
        <div>
          <h3>Requests per {bucketLabel} bucket</h3>
          <div className="legend">
            <span><span className="swatch" style={{ background: "var(--series-1)" }} />Succeeded</span>
            <span><span className="swatch" style={{ background: "var(--series-2)" }} />4xx</span>
            <span><span className="swatch" style={{ background: "var(--series-3)" }} />5xx</span>
          </div>
          <ColumnChart
            ariaLabel="Requests over time by result"
            loading={!metrics && !error}
            data={series.map((b) => ({
              label: time(b.t),
              values: { ok: b.count - b.clientErrors - b.serverErrors, client: b.clientErrors, server: b.serverErrors },
            }))}
            series={[
              { key: "ok", label: "Succeeded", color: "var(--series-1)" },
              { key: "client", label: "4xx", color: "var(--series-2)" },
              { key: "server", label: "5xx", color: "var(--series-3)" },
            ]}
            format={(v) => `${Math.round(v)}`}
          />
        </div>
        <div>
          <h3>p95 latency</h3>
          <div className="legend">
            <span>95% of requests in each bucket finished faster than this</span>
          </div>
          <LineChart
            ariaLabel="95th percentile latency over time"
            loading={!metrics && !error}
            points={series.map((b) => ({ x: time(b.t), tooltipTitle: time(b.t), value: b.p95 }))}
            color="var(--series-1)"
            label="p95"
            format={(v) => `${Math.round(v)} ms`}
          />
        </div>
      </div>
      <h3 style={{ marginTop: 14 }}>Slowest and busiest routes</h3>
      {!metrics ? (
        error ? null : <SkeletonRows />
      ) : metrics.routes.length === 0 ? (
        <div className="empty">No API traffic in this window.</div>
      ) : (
        <div className="table-wrap scroll-box">
          <table>
            <thead>
              <tr>
                <th>Route</th>
                <th className="num">Calls</th>
                <th className="num">p50</th>
                <th className="num">p95</th>
                <th className="num">4xx</th>
                <th className="num">5xx rate</th>
              </tr>
            </thead>
            <tbody>
              {metrics?.routes.map((r) => (
                <tr key={r.route}>
                  <td style={{ fontFamily: "ui-monospace, monospace", fontSize: 12 }}>{r.route}</td>
                  <td className="num">{r.count}</td>
                  <td className="num">{millis(r.p50)}</td>
                  <td className="num">{millis(r.p95)}</td>
                  <td className="num">{r.clientErrors}</td>
                  <td className={`num${r.serverErrors ? " down" : ""}`}>{pct(r.count ? r.serverErrors / r.count : null, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
