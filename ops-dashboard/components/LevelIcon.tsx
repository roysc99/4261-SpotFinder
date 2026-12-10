import type { Level } from "@/lib/types";

// One stroke weight for all four marks so the pills read as a single icon family.
const PATHS: Record<Level, string> = {
  plenty: "M3.5 8.5l3 3 6-7",
  few: "M8 4v5M8 11.6v.4",
  full: "M4.5 4.5l7 7M11.5 4.5l-7 7",
  unknown: "M4.5 8h7",
};

export function LevelIcon({ level }: { level: Level }) {
  return (
    <span className={`level-icon ${level}`} aria-hidden>
      <svg viewBox="0 0 16 16" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
        <path d={PATHS[level]} />
      </svg>
    </span>
  );
}
