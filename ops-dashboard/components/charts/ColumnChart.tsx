"use client";

import { useState } from "react";
import { compact, niceTicks, topRoundedBar, useWidth } from "./chartUtils";

export type Series = { key: string; label: string; color: string };
export type Column = { label: string; tooltipTitle?: string; values: Record<string, number> };

const M = { top: 10, right: 8, bottom: 24, left: 40 };
const GAP = 2;

/** Stacked (or single-series) column chart with a per-column hover tooltip. */
export function ColumnChart({
  data,
  series,
  height = 200,
  format = (v: number) => compact(v),
  ariaLabel,
  loading = false,
}: {
  data: Column[];
  series: Series[];
  height?: number;
  format?: (value: number) => string;
  ariaLabel: string;
  loading?: boolean;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const plotW = Math.max(0, width - M.left - M.right);
  const plotH = height - M.top - M.bottom;
  const totals = data.map((d) => series.reduce((sum, s) => sum + (d.values[s.key] ?? 0), 0));
  // Every column chart here shows counts, so ticks stay whole numbers.
  const ticks = niceTicks(Math.max(0, ...totals), 4, 1);
  const yMax = ticks[ticks.length - 1] || 1;
  const band = data.length ? plotW / data.length : 0;
  const barW = Math.max(2, Math.min(28, band * 0.62));
  const y = (v: number) => M.top + plotH - (v / yMax) * plotH;
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(1, Math.floor(plotW / 56))));

  return (
    <div ref={ref} className="chart" style={{ height }} aria-busy={loading || undefined}>
      {loading && <div className="skeleton skeleton-chart" />}
      {!loading && width > 0 && (
        <svg width={width} height={height} role="img" aria-label={ariaLabel} onMouseLeave={() => setHover(null)}>
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={M.left}
                x2={width - M.right}
                y1={y(tick)}
                y2={y(tick)}
                className={tick === 0 ? "axis-line" : "grid-line"}
              />
              <text x={M.left - 6} y={y(tick)} className="tick" textAnchor="end" dominantBaseline="middle">
                {format(tick)}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            const x = M.left + i * band + (band - barW) / 2;
            let base = 0;
            const segments = series
              .map((s) => ({ s, v: d.values[s.key] ?? 0 }))
              .filter(({ v }) => v > 0);
            return (
              <g key={i} opacity={hover === null || hover === i ? 1 : 0.55}>
                {segments.map(({ s, v }, index) => {
                  const top = y(base + v);
                  const bottom = y(base);
                  base += v;
                  const isTop = index === segments.length - 1;
                  // 2px surface gap between stacked segments.
                  const h = Math.max(0, bottom - top - (index > 0 ? GAP : 0));
                  return isTop ? (
                    <path key={s.key} d={topRoundedBar(x, top, barW, h)} fill={s.color} />
                  ) : (
                    <rect key={s.key} x={x} y={top} width={barW} height={h} fill={s.color} />
                  );
                })}
                {i % labelEvery === 0 && (
                  <text x={x + barW / 2} y={height - 6} className="tick" textAnchor="middle">
                    {d.label}
                  </text>
                )}
                <rect
                  x={M.left + i * band}
                  y={M.top}
                  width={band}
                  height={plotH}
                  fill="transparent"
                  onMouseEnter={() => setHover(i)}
                />
              </g>
            );
          })}
        </svg>
      )}
      {hover !== null && data[hover] && (
        <div
          className="tooltip"
          style={{
            left: Math.min(Math.max(M.left + hover * band + band / 2, 90), width - 90),
            top: Math.max(0, y(totals[hover]) - 8),
          }}
        >
          <div className="tooltip-title">{data[hover].tooltipTitle ?? data[hover].label}</div>
          {series.map((s) => (
            <div key={s.key} className="tooltip-row">
              <span className="swatch" style={{ background: s.color }} />
              <span>{s.label}</span>
              <span className="num">{format(data[hover].values[s.key] ?? 0)}</span>
            </div>
          ))}
          {series.length > 1 && (
            <div className="tooltip-row total">
              <span />
              <span>Total</span>
              <span className="num">{format(totals[hover])}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
