export function pct(value: number | null, digits = 0) {
  return value == null ? "—" : `${(value * 100).toFixed(digits)}%`;
}

export function seconds(ms: number | null) {
  if (ms == null) return "—";
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;
}

export function millis(ms: number | null) {
  return ms == null ? "—" : `${Math.round(ms)} ms`;
}

export function ago(iso: string | null, now: number) {
  if (!iso) return "never";
  const diff = Math.max(0, now - Date.parse(iso));
  if (diff < 45_000) return "just now";
  const minutes = Math.round(diff / 60_000);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export function clock(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" });
}

export const levelLabel: Record<string, string> = {
  plenty: "Plenty of seats",
  few: "A few seats",
  full: "Full",
  unknown: "No live reports",
};

export const outcomeLabel: Record<string, string> = {
  plenty: "Answered: plenty",
  few: "Answered: few",
  full: "Answered: full",
  not_now: "Tapped “Not now”",
  ignored: "Dismissed / left",
  timed_out: "Timed out",
};
