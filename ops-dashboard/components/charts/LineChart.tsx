"use client";

import { useState } from "react";
import { compact, niceTicks, useWidth } from "./chartUtils";

const M = { top: 10, right: 12, bottom: 24, left: 48 };

/** Single-series line with a crosshair tooltip. Null values break the line. */
export function LineChart({
  points,
  color,
  label,
  height = 200,
  format = (v: number) => compact(v),
  ariaLabel,
  loading = false,
}: {
  points: { x: string; tooltipTitle: string; value: number | null }[];
  color: string;
  label: string;
  height?: number;
  format?: (value: number) => string;
  ariaLabel: string;
  loading?: boolean;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const plotW = Math.max(0, width - M.left - M.right);
  const plotH = height - M.top - M.bottom;
  const ticks = niceTicks(Math.max(0, ...points.map((p) => p.value ?? 0)));
  const yMax = ticks[ticks.length - 1] || 1;
  const x = (i: number) => M.left + (points.length > 1 ? (i / (points.length - 1)) * plotW : plotW / 2);
  const y = (v: number) => M.top + plotH - (v / yMax) * plotH;
  const labelEvery = Math.max(1, Math.ceil(points.length / Math.max(1, Math.floor(plotW / 64))));

  let d = "";
  let pen = false;
  points.forEach((p, i) => {
    if (p.value == null) {
      pen = false;
      return;
    }
    d += `${pen ? "L" : "M"}${x(i)},${y(p.value)}`;
    pen = true;
  });

  const onMove = (event: React.MouseEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const position = event.clientX - box.left - M.left;
    const index = Math.round((position / Math.max(1, plotW)) * (points.length - 1));
    setHover(index >= 0 && index < points.length ? index : null);
  };
  const hovered = hover === null ? null : points[hover];

  return (
    <div ref={ref} className="chart" style={{ height }} aria-busy={loading || undefined}>
      {loading && <div className="skeleton skeleton-chart" />}
      {!loading && width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={ariaLabel}
          onMouseMove={onMove}
          onMouseLeave={() => setHover(null)}
        >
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
          {points.map((p, i) =>
            i % labelEvery === 0 ? (
              <text key={i} x={x(i)} y={height - 6} className="tick" textAnchor="middle">
                {p.x}
              </text>
            ) : null,
          )}
          <path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {/* Isolated points (neighbours missing) would otherwise be invisible. */}
          {points.map((p, i) =>
            p.value != null && points[i - 1]?.value == null && points[i + 1]?.value == null ? (
              <circle key={i} cx={x(i)} cy={y(p.value)} r={3} fill={color} />
            ) : null,
          )}
          {hover !== null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={M.top} y2={M.top + plotH} className="crosshair" />
              {hovered?.value != null && (
                <circle cx={x(hover)} cy={y(hovered.value)} r={4.5} fill={color} className="ring" />
              )}
            </g>
          )}
        </svg>
      )}
      {hovered && hover !== null && (
        <div
          className="tooltip"
          style={{ left: Math.min(Math.max(x(hover), 90), width - 90), top: Math.max(0, y(hovered.value ?? 0) - 12) }}
        >
          <div className="tooltip-title">{hovered.tooltipTitle}</div>
          <div className="tooltip-row">
            <span className="swatch" style={{ background: color }} />
            <span>{label}</span>
            <span className="num">{hovered.value == null ? "no traffic" : format(hovered.value)}</span>
          </div>
        </div>
      )}
    </div>
  );
}
