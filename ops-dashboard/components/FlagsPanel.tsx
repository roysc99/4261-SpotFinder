"use client";

import { useEffect, useState } from "react";
import { opsFetch } from "@/lib/api";
import type { Experiment, ExperimentKey, Flags, FlagsMeta } from "@/lib/types";
import { SkeletonRows } from "./Skeleton";

const NUMBER_FIELDS: { key: "promptTimeoutSeconds" | "repromptMinutes" | "atPlaceRadiusMeters"; label: string; hint: string; min: number; max: number }[] = [
  { key: "promptTimeoutSeconds", label: "Prompt timeout (s)", hint: "How long the card stays up before it counts as timed out", min: 3, max: 120 },
  { key: "repromptMinutes", label: "Re-prompt interval (min)", hint: "Wait before asking again at the same place", min: 5, max: 1440 },
  { key: "atPlaceRadiusMeters", label: "At-place radius (m)", hint: "How close counts as being at a place", min: 25, max: 500 },
];

const EXPERIMENTS: { key: ExperimentKey; title: string; unit: string; min: number; max: number; description: string }[] = [
  {
    key: "expirationWindow",
    title: "Report expiration window",
    unit: "min",
    min: 5,
    max: 240,
    description: "How long a seat report counts toward a place's live level (e.g. 60 vs 45 min).",
  },
  {
    key: "dwellThreshold",
    title: "Dwell threshold",
    unit: "min",
    min: 0,
    max: 60,
    description: "How long someone must be at a place before the seating prompt appears.",
  },
];

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function FlagsPanel({
  meta,
  error,
  onSaved,
}: {
  meta: FlagsMeta | null;
  error: string | null;
  onSaved: (meta: FlagsMeta) => void;
}) {
  const [draft, setDraft] = useState<Flags | null>(meta?.flags ?? null);
  const [base, setBase] = useState<Flags | null>(meta?.flags ?? null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const dirty = draft && base ? !same(draft, base) : false;
  const changedElsewhere = !!meta && !!base && !same(meta.flags, base);

  // Adopt server values when nothing is being edited; otherwise keep the edit and warn.
  useEffect(() => {
    if (!meta) return;
    if (!dirty) {
      setDraft(meta.flags);
      setBase(meta.flags);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta]);

  if (!draft) {
    return (
      <section className="card">
        <h2>Feature flags</h2>
        {error ? <div className="error">{error}</div> : <SkeletonRows rows={5} />}
      </section>
    );
  }

  const setExperiment = (key: ExperimentKey, patch: Partial<Experiment>) =>
    setDraft({ ...draft, experiments: { ...draft.experiments, [key]: { ...draft.experiments[key], ...patch } } });

  const save = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      const next = await opsFetch<FlagsMeta>("flags", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ flags: draft, note }),
      });
      setBase(next.flags);
      setDraft(next.flags);
      setNote("");
      setSavedAt(Date.now());
      onSaved(next);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Could not save flags.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card" aria-labelledby="flags-title">
      <div className="card-head">
        <div>
          <h2 id="flags-title">Feature flags &amp; experiments</h2>
          <div className="card-sub">
            Apps pick up changes within about 2 minutes, or right away when reopened.
            {meta?.updatedAt && ` Last saved ${new Date(meta.updatedAt).toLocaleString()}.`}
          </div>
        </div>
      </div>
      <div className="flags">
        {changedElsewhere && dirty && (
          <div className="banner" role="status">
            Someone else saved flags while you were editing.{" "}
            <button className="btn" onClick={() => { setDraft(meta!.flags); setBase(meta!.flags); }}>
              Load theirs
            </button>
          </div>
        )}
        <label className="toggle">
          <input
            type="checkbox"
            checked={draft.promptsEnabled}
            onChange={(e) => setDraft({ ...draft, promptsEnabled: e.target.checked })}
          />
          <span>
            <strong>Seating prompt enabled</strong>
            <span className="muted"> · kill switch for the in-app “How much seating?” card</span>
          </span>
        </label>
        {NUMBER_FIELDS.map((field) => (
          <div className="field" key={field.key}>
            <label htmlFor={field.key}>
              {field.label}
              <span className="hint">{field.hint}</span>
            </label>
            <input
              id={field.key}
              type="number"
              min={field.min}
              max={field.max}
              step={1}
              value={draft[field.key]}
              onChange={(e) => setDraft({ ...draft, [field.key]: Math.round(Number(e.target.value)) })}
            />
          </div>
        ))}

        {EXPERIMENTS.map((exp) => {
          const value = draft.experiments[exp.key];
          return (
            <div className="experiment" key={exp.key}>
              <div className="experiment-head">
                <div>
                  <h3>{exp.title}</h3>
                  <div className="card-sub">{exp.description}</div>
                </div>
                <label className="toggle">
                  <input
                    type="checkbox"
                    checked={value.enabled}
                    onChange={(e) => setExperiment(exp.key, { enabled: e.target.checked })}
                  />
                  A/B test
                </label>
              </div>
              <div className="field">
                <label htmlFor={`${exp.key}-control`}>
                  {value.enabled ? "Control" : "Value for everyone"} ({exp.unit})
                </label>
                <input
                  id={`${exp.key}-control`}
                  type="number"
                  min={exp.min}
                  max={exp.max}
                  value={value.control}
                  onChange={(e) => setExperiment(exp.key, { control: Math.round(Number(e.target.value)) })}
                />
              </div>
              {value.enabled && (
                <>
                  <div className="field">
                    <label htmlFor={`${exp.key}-treatment`}>Treatment ({exp.unit})</label>
                    <input
                      id={`${exp.key}-treatment`}
                      type="number"
                      min={exp.min}
                      max={exp.max}
                      value={value.treatment}
                      onChange={(e) => setExperiment(exp.key, { treatment: Math.round(Number(e.target.value)) })}
                    />
                  </div>
                  <div>
                    <label htmlFor={`${exp.key}-split`} className="card-sub">
                      Traffic split: {100 - value.treatmentPercent}% control · {value.treatmentPercent}% treatment
                    </label>
                    <input
                      id={`${exp.key}-split`}
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={value.treatmentPercent}
                      onChange={(e) => setExperiment(exp.key, { treatmentPercent: Number(e.target.value) })}
                    />
                    <div className="split-bar" aria-hidden>
                      <div style={{ width: `${100 - value.treatmentPercent}%`, background: "var(--series-1)" }} />
                      <div style={{ width: `${value.treatmentPercent}%`, background: "var(--series-2)" }} />
                    </div>
                  </div>
                </>
              )}
            </div>
          );
        })}

        <input
          className="note-input"
          placeholder="Change note (optional), e.g. “Start 45-min window test”"
          value={note}
          maxLength={200}
          onChange={(e) => setNote(e.target.value)}
        />
        <div className="row">
          <button className="btn primary" disabled={!dirty || saving} onClick={() => void save()}>
            {saving ? "Saving…" : "Save & roll out"}
          </button>
          <button className="btn" disabled={!dirty || saving} onClick={() => setDraft(base)}>
            Discard
          </button>
          <button className="btn" disabled={saving || !meta || same(draft, meta.defaults)} onClick={() => setDraft(meta!.defaults)}>
            Reset to defaults
          </button>
          {savedAt && !dirty && <span className="card-sub">Saved.</span>}
        </div>
        {(saveError || error) && <div className="error">{saveError || error}</div>}
        {meta && meta.history.length > 0 && (
          <details>
            <summary>Change history ({meta.history.length})</summary>
            <ul className="history">
              {meta.history.map((h) => (
                <li key={h.id}>
                  <strong>{h.changedAt ? new Date(h.changedAt).toLocaleString() : "pending"}</strong>
                  {h.note ? ` — ${h.note}` : ""}
                  <br />
                  prompts {h.flags.promptsEnabled ? "on" : "off"} · timeout {h.flags.promptTimeoutSeconds}s · re-prompt{" "}
                  {h.flags.repromptMinutes}m · radius {h.flags.atPlaceRadiusMeters}m · expiration{" "}
                  {h.flags.experiments.expirationWindow.enabled
                    ? `${h.flags.experiments.expirationWindow.control}/${h.flags.experiments.expirationWindow.treatment}m A/B`
                    : `${h.flags.experiments.expirationWindow.control}m`}{" "}
                  · dwell{" "}
                  {h.flags.experiments.dwellThreshold.enabled
                    ? `${h.flags.experiments.dwellThreshold.control}/${h.flags.experiments.dwellThreshold.treatment}m A/B`
                    : `${h.flags.experiments.dwellThreshold.control}m`}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </section>
  );
}
