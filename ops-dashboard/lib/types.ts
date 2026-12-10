export type Level = "plenty" | "few" | "full" | "unknown";
export type Outcome = "plenty" | "few" | "full" | "not_now" | "ignored" | "timed_out";
export type Arm = "control" | "treatment" | null;
export type ExperimentKey = "expirationWindow" | "dwellThreshold";

export type LiveStatus = { level: Level; reportCount: number; latestReportAt: string | null };

export type CapacityPlace = {
  placeId: string;
  placeName: string;
  live: Record<string, LiveStatus>;
  reports: { level: Exclude<Level, "unknown">; at: string }[];
};

export type Capacity = {
  generatedAt: string;
  windows: number[];
  defaultWindow: number;
  lookbackMinutes: number;
  places: CapacityPlace[];
};

export type PromptRow = {
  id: string;
  user: string | null;
  placeId: string;
  placeName: string;
  outcome: Outcome;
  responseTimeMs: number | null;
  timeVisibleMs: number | null;
  timeoutMs: number | null;
  shownAt: string | null;
  endedAt: string | null;
  localHour: number | null;
  dayOfWeek: string | null;
  variants: Partial<Record<ExperimentKey, Arm>> | null;
  promptDelayMs: number | null;
};

export type Prompts = { days: number; truncated: boolean; /** Missing from backends deployed before this field existed. */
  lastPromptAt?: string | null; rows: PromptRow[] };

export type MetricStats = {
  count: number;
  serverErrors: number;
  clientErrors: number;
  p50: number | null;
  p95: number | null;
};

export type Metrics = {
  windowMinutes: number;
  bucketMs: number;
  trackingSince: string;
  totals: MetricStats;
  series: (MetricStats & { t: string })[];
  routes: (MetricStats & { route: string })[];
};

export type Experiment = { enabled: boolean; treatmentPercent: number; control: number; treatment: number };

export type Flags = {
  promptsEnabled: boolean;
  promptTimeoutSeconds: number;
  repromptMinutes: number;
  atPlaceRadiusMeters: number;
  experiments: Record<ExperimentKey, Experiment>;
};

export type FlagsMeta = {
  flags: Flags;
  defaults: Flags;
  updatedAt: string | null;
  history: { id: string; changedAt: string | null; flags: Flags; note: string }[];
};

export type OpsEvent =
  | { type: "hello"; at: string }
  | { type: "request"; at: string; method: string; route: string; status: number; ms: number; user: string | null }
  | {
      type: "report";
      at: string;
      id: string;
      placeId: string;
      placeName: string;
      level: Exclude<Level, "unknown">;
      user: string | null;
    }
  | ({ type: "prompt"; at: string } & Omit<PromptRow, "placeName">)
  | { type: "flags"; at: string; flags: Flags; note: string };
