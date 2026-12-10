import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { badRequest } from "../../utils/validation.js";

const CACHE_MS = 15_000;

export const DEFAULT_FLAGS = Object.freeze({
  promptsEnabled: true,
  promptTimeoutSeconds: 10,
  repromptMinutes: 60,
  atPlaceRadiusMeters: 100,
  experiments: {
    expirationWindow: { enabled: false, treatmentPercent: 50, control: 60, treatment: 45 },
    dwellThreshold: { enabled: false, treatmentPercent: 50, control: 2, treatment: 5 },
  },
});

const LIMITS = {
  promptTimeoutSeconds: [3, 120],
  repromptMinutes: [5, 24 * 60],
  atPlaceRadiusMeters: [25, 500],
  expirationWindow: [5, 240],
  dwellThreshold: [0, 60],
};

const EXPERIMENTS = Object.keys(DEFAULT_FLAGS.experiments);

function inRange(value, [min, max]) {
  return Number.isInteger(value) && value >= min && value <= max;
}

export function normalizeFlags(stored = {}) {
  const pick = (key) => (inRange(stored[key], LIMITS[key]) ? stored[key] : DEFAULT_FLAGS[key]);
  const experiments = {};
  for (const key of EXPERIMENTS) {
    const fallback = DEFAULT_FLAGS.experiments[key];
    const value = stored.experiments?.[key] ?? {};
    experiments[key] = {
      enabled: typeof value.enabled === "boolean" ? value.enabled : fallback.enabled,
      treatmentPercent: inRange(value.treatmentPercent, [0, 100]) ? value.treatmentPercent : fallback.treatmentPercent,
      control: inRange(value.control, LIMITS[key]) ? value.control : fallback.control,
      treatment: inRange(value.treatment, LIMITS[key]) ? value.treatment : fallback.treatment,
    };
  }
  return {
    promptsEnabled: typeof stored.promptsEnabled === "boolean" ? stored.promptsEnabled : DEFAULT_FLAGS.promptsEnabled,
    promptTimeoutSeconds: pick("promptTimeoutSeconds"),
    repromptMinutes: pick("repromptMinutes"),
    atPlaceRadiusMeters: pick("atPlaceRadiusMeters"),
    experiments,
  };
}

export function validateFlags(body) {
  if (!body || typeof body !== "object") throw badRequest("Flags must be an object.");
  if (typeof body.promptsEnabled !== "boolean") throw badRequest("promptsEnabled must be true or false.");
  for (const key of ["promptTimeoutSeconds", "repromptMinutes", "atPlaceRadiusMeters"]) {
    if (!inRange(body[key], LIMITS[key])) {
      throw badRequest(`${key} must be a whole number from ${LIMITS[key][0]} to ${LIMITS[key][1]}.`);
    }
  }
  for (const key of EXPERIMENTS) {
    const value = body.experiments?.[key];
    if (!value || typeof value.enabled !== "boolean") throw badRequest(`${key}.enabled must be true or false.`);
    if (!inRange(value.treatmentPercent, [0, 100])) throw badRequest(`${key}.treatmentPercent must be 0–100.`);
    for (const arm of ["control", "treatment"]) {
      if (!inRange(value[arm], LIMITS[key])) {
        throw badRequest(`${key}.${arm} must be a whole number from ${LIMITS[key][0]} to ${LIMITS[key][1]}.`);
      }
    }
  }
  return normalizeFlags(body);
}

export function bucketFor(uid, experiment) {
  const digest = createHash("sha256").update(`${experiment}:${uid}`).digest();
  return digest.readUInt32BE(0) % 100;
}

export function assignVariants(uid, flags) {
  const variants = {};
  const values = {};
  for (const key of EXPERIMENTS) {
    const experiment = flags.experiments[key];
    if (!experiment.enabled) {
      variants[key] = null;
      values[key] = experiment.control;
      continue;
    }
    const arm = bucketFor(uid, key) < experiment.treatmentPercent ? "treatment" : "control";
    variants[key] = arm;
    values[key] = experiment[arm];
  }
  return { variants, values };
}

export function resolveClientConfig(uid, flags) {
  const { variants, values } = assignVariants(uid, flags);
  return {
    promptsEnabled: flags.promptsEnabled,
    promptTimeoutMs: flags.promptTimeoutSeconds * 1000,
    promptDelayMs: values.dwellThreshold * 60_000,
    repromptMs: flags.repromptMinutes * 60_000,
    atPlaceRadiusMeters: flags.atPlaceRadiusMeters,
    busynessExpirationMinutes: values.expirationWindow,
    variants,
  };
}

export function createFlagsService(db, { now = Date.now } = {}) {
  const ref = db.collection("config").doc("featureFlags");
  const history = db.collection("configHistory");
  let cache = null;

  async function getFlags() {
    if (cache && now() - cache.loadedAt < CACHE_MS) return cache.flags;
    try {
      const snapshot = await ref.get();
      const data = snapshot.data();
      cache = {
        flags: normalizeFlags(data),
        updatedAt: data?.updatedAt?.toDate?.().toISOString() ?? null,
        loadedAt: now(),
      };
    } catch (error) {
      console.warn("Could not load feature flags; using last known or default values.", error);
      if (!cache) return normalizeFlags();
    }
    return cache.flags;
  }

  async function getFlagsWithMeta() {
    const flags = await getFlags();
    const changes = await history.orderBy("changedAt", "desc").limit(15).get();
    return {
      flags,
      defaults: normalizeFlags(),
      updatedAt: cache?.updatedAt ?? null,
      history: changes.docs.map((doc) => ({
        id: doc.id,
        changedAt: doc.data().changedAt?.toDate?.().toISOString() ?? null,
        flags: normalizeFlags(doc.data().flags),
        note: doc.data().note ?? "",
      })),
    };
  }

  async function updateFlags(body, note = "") {
    const flags = validateFlags(body);
    const batch = db.batch();
    batch.set(ref, { ...flags, updatedAt: FieldValue.serverTimestamp() });
    batch.set(history.doc(), {
      flags,
      note: typeof note === "string" ? note.trim().slice(0, 200) : "",
      changedAt: FieldValue.serverTimestamp(),
    });
    await batch.commit();
    cache = { flags, updatedAt: new Date(now()).toISOString(), loadedAt: now() };
    return flags;
  }

  return { getFlags, getFlagsWithMeta, updateFlags };
}
