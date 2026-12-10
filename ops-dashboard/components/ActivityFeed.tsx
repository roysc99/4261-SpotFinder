"use client";

import { useState } from "react";
import { clock, levelLabel, outcomeLabel, seconds } from "@/lib/format";
import type { OpsEvent } from "@/lib/types";

export type FeedItem = OpsEvent & { key: string; placeName?: string };
type Kind = "report" | "prompt" | "request" | "flags";

const KINDS: { kind: Kind; label: string }[] = [
  { kind: "report", label: "Seat reports" },
  { kind: "prompt", label: "Prompts" },
  { kind: "request", label: "API calls" },
  { kind: "flags", label: "Flag changes" },
];

function describe(item: FeedItem) {
  switch (item.type) {
    case "report":
      return { kind: "Seat report", detail: `${item.placeName} · ${levelLabel[item.level]} · user ${item.user ?? "?"}` };
    case "prompt":
      return {
        kind: outcomeLabel[item.outcome] ?? item.outcome,
        detail: `${item.placeName ?? item.placeId} · ${
          item.responseTimeMs != null ? `answered in ${seconds(item.responseTimeMs)}` : `visible ${seconds(item.timeVisibleMs)}`
        } · user ${item.user ?? "?"}`,
      };
    case "request":
      return {
        kind: `${item.method} ${item.route}`,
        detail: `${item.status} · ${Math.round(item.ms)} ms${item.user ? ` · user ${item.user}` : ""}`,
      };
    case "flags":
      return { kind: "Feature flags updated", detail: item.note || "No note" };
    default:
      return { kind: "Connected", detail: "" };
  }
}

export function ActivityFeed({ items }: { items: FeedItem[] }) {
  const [shown, setShown] = useState<Record<Kind, boolean>>({ report: true, prompt: true, request: true, flags: true });
  const visible = items.filter((item) => item.type !== "hello" && shown[item.type as Kind]);

  return (
    <section className="card" aria-labelledby="feed-title">
      <div className="card-head">
        <div>
          <h2 id="feed-title">Live activity</h2>
          <div className="card-sub">Every app tap that reaches the API, as it happens</div>
        </div>
      </div>
      <div className="row" style={{ marginBottom: 8 }}>
        {KINDS.map(({ kind, label }) => (
          <button
            key={kind}
            className="chip"
            aria-pressed={shown[kind]}
            onClick={() => setShown((s) => ({ ...s, [kind]: !s[kind] }))}
          >
            {label}
          </button>
        ))}
      </div>
      {visible.length === 0 ? (
        <div className="empty">Waiting for activity… open the app and tap something.</div>
      ) : (
        <ul className="feed" aria-live="polite">
          {visible.map((item) => {
            const { kind, detail } = describe(item);
            return (
              <li key={item.key}>
                <time dateTime={item.at}>{clock(item.at)}</time>
                <div>
                  <div className="kind">{kind}</div>
                  <div className="detail">{detail}</div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
