import type { Outcome, PromptRow } from "./types";

export const ANSWERS: Outcome[] = ["plenty", "few", "full"];
export const isAnswer = (outcome: Outcome) => ANSWERS.includes(outcome);

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export type PromptSummary = {
  shown: number;
  answered: number;
  notNow: number;
  ignored: number;
  timedOut: number;
  answerRate: number | null;
  medianResponseMs: number | null;
  users: number;
};

export function summarizePrompts(rows: PromptRow[]): PromptSummary {
  const answered = rows.filter((row) => isAnswer(row.outcome));
  return {
    shown: rows.length,
    answered: answered.length,
    notNow: rows.filter((row) => row.outcome === "not_now").length,
    ignored: rows.filter((row) => row.outcome === "ignored").length,
    timedOut: rows.filter((row) => row.outcome === "timed_out").length,
    answerRate: rows.length ? answered.length / rows.length : null,
    medianResponseMs: median(answered.flatMap((row) => (row.responseTimeMs == null ? [] : [row.responseTimeMs]))),
    users: new Set(rows.map((row) => row.user)).size,
  };
}

function normalCdf(z: number) {
  // Abramowitz–Stegun approximation; plenty for a dashboard p-value.
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

/** Two-sided two-proportion z-test. Null when either arm is too small to say anything. */
export function twoProportionTest(successA: number, totalA: number, successB: number, totalB: number) {
  if (totalA < 5 || totalB < 5) return null;
  const pA = successA / totalA;
  const pB = successB / totalB;
  const pooled = (successA + successB) / (totalA + totalB);
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / totalA + 1 / totalB));
  if (se === 0) return { diff: pB - pA, p: 1 };
  const z = (pB - pA) / se;
  return { diff: pB - pA, p: 2 * (1 - normalCdf(Math.abs(z))) };
}
