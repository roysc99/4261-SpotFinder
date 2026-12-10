"use client";

import { pct, seconds } from "@/lib/format";
import { summarizePrompts, twoProportionTest } from "@/lib/stats";
import type { ExperimentKey, Flags, Prompts } from "@/lib/types";

const META: Record<ExperimentKey, { title: string; unit: string; question: string }> = {
  dwellThreshold: {
    title: "Dwell threshold",
    unit: "min at a place before prompt",
    question: "Does waiting longer before asking get more answers?",
  },
  expirationWindow: {
    title: "Report expiration window",
    unit: "min a report stays live",
    question: "Does a shorter live window change how people respond to prompts?",
  },
};

export function Experiments({ prompts, flags }: { prompts: Prompts | null; flags: Flags | null }) {
  const rows = prompts?.rows ?? [];
  return (
    <section className="card" aria-labelledby="ab-title">
      <div className="card-head">
        <div>
          <h2 id="ab-title">A/B results</h2>
          <div className="card-sub">
            Prompts in the selected range, split by the arm each user was in when the prompt ended. Users are assigned
            by a stable hash of their account.
          </div>
        </div>
      </div>
      <div className="split">
        {(Object.keys(META) as ExperimentKey[]).map((key) => {
          const experiment = flags?.experiments[key];
          const control = summarizePrompts(rows.filter((r) => r.variants?.[key] === "control"));
          const treatment = summarizePrompts(rows.filter((r) => r.variants?.[key] === "treatment"));
          const test = twoProportionTest(control.answered, control.shown, treatment.answered, treatment.shown);
          return (
            <div key={key}>
              <h3>
                {META[key].title}{" "}
                <span className="muted" style={{ fontWeight: 400 }}>
                  · {experiment?.enabled ? `running, ${experiment.treatmentPercent}% in treatment` : "not running"}
                </span>
              </h3>
              <div className="card-sub" style={{ margin: "2px 0 8px" }}>
                {META[key].question}
              </div>
              <table className="ab-table">
                <thead>
                  <tr>
                    <th>Arm</th>
                    <th className="num">Users</th>
                    <th className="num">Prompts</th>
                    <th className="num">Answer rate</th>
                    <th className="num">Median time</th>
                  </tr>
                </thead>
                <tbody>
                  {(
                    [
                      ["Control", control, experiment?.control, "var(--series-1)"],
                      ["Treatment", treatment, experiment?.treatment, "var(--series-2)"],
                    ] as const
                  ).map(([label, s, value, color]) => (
                    <tr key={label}>
                      <td>
                        <span className="arm-label">
                          <span className="swatch" style={{ background: color }} />
                          {label}
                        </span>
                        {value != null && (
                          <span className="arm-value">
                            {value} {META[key].unit}
                          </span>
                        )}
                      </td>
                      <td className="num">{s.users}</td>
                      <td className="num">{s.shown}</td>
                      <td className="num">{pct(s.answerRate, 1)}</td>
                      <td className="num">{seconds(s.medianResponseMs)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="card-sub" style={{ marginTop: 6 }}>
                {test ? (
                  <>
                    Treatment vs control:{" "}
                    <strong className={test.diff >= 0 ? "up" : "down"}>
                      {test.diff >= 0 ? "+" : "−"}
                      {Math.abs(test.diff * 100).toFixed(1)} pts
                    </strong>{" "}
                    answer rate · p = {test.p < 0.001 ? "<0.001" : test.p.toFixed(3)}
                    {test.p < 0.05 ? " (significant at 95%)" : " (not significant yet)"}
                  </>
                ) : (
                  "Needs at least 5 prompts in each arm before comparing."
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
