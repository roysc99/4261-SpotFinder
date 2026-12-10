import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { badRequest, text, validId } from "../../utils/validation.js";

export const EXPIRATION_CUTOFF = 60;
const HISTORY_DAYS = 30;
const MIN_HISTORY_REPORTS = 3;
const MIN_HISTORY_DAYS = 2;
const REPORT_SCORES = { plenty: 0, few: 1, full: 2 };

function timeSlot(formatter, timestamp) {
  const parts = Object.fromEntries(
    formatter.formatToParts(timestamp).map(({ type, value }) => [type, value]),
  );
  return {
    weekday: parts.weekday,
    hour: parts.hour,
    date: `${parts.year}-${parts.month}-${parts.day}`,
  };
}

function readReports(snapshot) {
  return snapshot.docs.flatMap((document) => {
    const { level, createdAt } = document.data();
    const reportedAt = createdAt?.toMillis?.();
    return Object.hasOwn(REPORT_SCORES, level) && Number.isFinite(reportedAt)
      ? [{ level, reportedAt }]
      : [];
  });
}

function summarize(reports, currentTime) {
  if (reports.length === 0) {
    return { level: "unknown", reportCount: 0, latestReportAt: null };
  }

  let totalScore = 0;
  let totalWeight = 0;
  let latestReportAt = null;
  for (const report of reports) {
    let weight = 1;
    if (currentTime !== undefined) {
      const ageMinutes = (currentTime - report.reportedAt) / (60 * 1000);
      if (ageMinutes <= 20) weight = 3;
      else if (ageMinutes <= 40) weight = 2;
    }
    totalScore += REPORT_SCORES[report.level] * weight;
    totalWeight += weight;
    if (latestReportAt === null || report.reportedAt > latestReportAt) {
      latestReportAt = report.reportedAt;
    }
  }

  const average = totalScore / totalWeight;
  return {
    level: average < 0.5 ? "plenty" : average < 1.5 ? "few" : "full",
    reportCount: reports.length,
    latestReportAt:
      latestReportAt === null ? null : new Date(latestReportAt).toISOString(),
  };
}

export function createBusynessService(db, { now = Date.now } = {}) {
  async function savePromptLog(userId, placeId, body = {}, experiment = null) {
    validId(placeId);
    const promptId = text(body.promptId, "Prompt ID", 80);
    if (!/^[a-zA-Z0-9_-]+$/.test(promptId)) {
      throw badRequest("A valid prompt ID is required.");
    }
    const outcome = body.outcome;
    if (
      !["plenty", "few", "full", "not_now", "ignored", "timed_out"].includes(
        outcome,
      )
    )
      throw badRequest("A valid prompt outcome is required.");
    const elapsedMs = body.elapsedMs;
    const timeoutMs = body.timeoutMs;
    if (
      !Number.isSafeInteger(elapsedMs) ||
      elapsedMs < 0 ||
      elapsedMs > 86400000 ||
      !Number.isSafeInteger(timeoutMs) ||
      timeoutMs < 1000 ||
      timeoutMs > 600000
    ) {
      throw badRequest("Valid prompt durations in milliseconds are required.");
    }
    const shownMs =
      typeof body.shownAt === "string" ? Date.parse(body.shownAt) : NaN;
    const endedMs =
      typeof body.endedAt === "string" ? Date.parse(body.endedAt) : NaN;
    if (
      !Number.isFinite(shownMs) ||
      !Number.isFinite(endedMs) ||
      [shownMs, endedMs].some(
        (value) =>
          new Date(value).getUTCFullYear() < 1 ||
          new Date(value).getUTCFullYear() > 9999,
      )
    ) {
      throw badRequest("Valid prompt timestamps are required.");
    }
    const timeZone = text(body.timeZone, "Time zone", 100);
    let local;
    try {
      const formatter = new Intl.DateTimeFormat("en-US", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        weekday: "long",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
      });
      local = Object.fromEntries(
        formatter
          .formatToParts(endedMs)
          .map(({ type, value }) => [type, value]),
      );
    } catch {
      throw badRequest("A valid time zone is required.");
    }
    const unanswered = outcome === "ignored" || outcome === "timed_out";
    const ref = db
      .collection("promptLogs")
      .doc(`${userId}_${promptId}_${endedMs}`);
    let created = false;
    await db.runTransaction(async (transaction) => {
      created = false;
      const existing = await transaction.get(ref);
      if (existing.exists) return;
      created = true;
      transaction.create(ref, {
        userId,
        placeId,
        outcome,
        responseTimeMs: unanswered ? null : elapsedMs,
        timeVisibleMs: elapsedMs,
        timeoutMs,
        shownAt: Timestamp.fromMillis(shownMs),
        endedAt: Timestamp.fromMillis(endedMs),
        localDate: `${local.year}-${local.month}-${local.day}`,
        dayOfWeek: local.weekday,
        localHour: Number(local.hour),
        ...(experiment ? { variants: experiment.variants, promptDelayMs: experiment.promptDelayMs } : {}),
        createdAt: FieldValue.serverTimestamp(),
      });
    });
    return {
      id: ref.id,
      created,
      log: {
        placeId,
        outcome,
        responseTimeMs: unanswered ? null : elapsedMs,
        timeVisibleMs: elapsedMs,
        timeoutMs,
        shownAt: new Date(shownMs).toISOString(),
        endedAt: new Date(endedMs).toISOString(),
        localHour: Number(local.hour),
        dayOfWeek: local.weekday,
        promptDelayMs: experiment?.promptDelayMs ?? null,
      },
    };
  }

  async function saveBusynessReport({ placeId, placeName, level, userId }) {
    validId(placeId);
    const name = text(placeName, "Place name", 200);
    const place = db.collection("places").doc(placeId);
    const report = place.collection("busynessReports").doc();
    const data = {
      placeId,
      level,
      userId,
      createdAt: FieldValue.serverTimestamp(),
    };
    const batch = db.batch();
    batch.set(place, { placeId, placeName: name }, { merge: true });
    batch.set(report, data);
    batch.set(
      db.collection("users").doc(userId).collection("reports").doc(report.id),
      data,
    );
    await batch.commit();

    return { id: report.id, placeId, placeName: name, level, userId };
  }

  async function findBusyness(placeId, timeZone = "UTC", { expirationMinutes = EXPIRATION_CUTOFF } = {}) {
    validId(placeId);
    let formatter;
    try {
      if (typeof timeZone !== "string" || timeZone.length > 100)
        throw new Error();
      formatter = new Intl.DateTimeFormat("en-US", {
        timeZone,
        weekday: "short",
        hour: "2-digit",
        hourCycle: "h23",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });
    } catch {
      throw badRequest("A valid timeZone is required.");
    }

    const currentTime = now();
    const cutoff = Timestamp.fromMillis(
      currentTime - expirationMinutes * 60 * 1000,
    );
    const reports = db
      .collection("places")
      .doc(placeId)
      .collection("busynessReports");
    const [recentSnapshot, historicalSnapshot] = await Promise.all([
      reports
        .where("createdAt", ">=", cutoff)
        .where("createdAt", "<=", Timestamp.fromMillis(currentTime))
        .get(),
      reports
        .where(
          "createdAt",
          ">=",
          Timestamp.fromMillis(
            currentTime - HISTORY_DAYS * 24 * 60 * 60 * 1000,
          ),
        )
        .where("createdAt", "<", cutoff)
        .get(),
    ]);
    const currentSlot = timeSlot(formatter, currentTime);
    const sampleDates = new Set();
    const historicalReports = readReports(historicalSnapshot).filter(
      (report) => {
        const slot = timeSlot(formatter, report.reportedAt);
        const matches =
          slot.weekday === currentSlot.weekday &&
          slot.hour === currentSlot.hour &&
          slot.date !== currentSlot.date;
        if (matches) sampleDates.add(slot.date);
        return matches;
      },
    );

    // A single visit should not be presented as a typical weekly pattern.
    const hasHistory =
      historicalReports.length >= MIN_HISTORY_REPORTS &&
      sampleDates.size >= MIN_HISTORY_DAYS;
    return {
      placeId,
      live: summarize(readReports(recentSnapshot), currentTime),
      historical: summarize(hasHistory ? historicalReports : []),
    };
  }

  /**
   * Ops view of every cafe with recent reports: the live level under each requested
   * expiration window (so A/B arms can be compared side by side) plus the raw reports.
   */
  async function findCapacity({ windows = [EXPIRATION_CUTOFF], lookbackMinutes = 180, limit = 150 } = {}) {
    const currentTime = now();
    const lookback = Math.max(lookbackMinutes, ...windows);
    const since = Timestamp.fromMillis(currentTime - lookback * 60 * 1000);
    const places = await db.collection("places").limit(limit).get();
    const results = await Promise.all(
      places.docs.map(async (place) => {
        const snapshot = await place.ref
          .collection("busynessReports")
          .where("createdAt", ">=", since)
          .get();
        const reports = readReports(snapshot).sort((a, b) => b.reportedAt - a.reportedAt);
        const live = {};
        for (const window of windows) {
          const cutoff = currentTime - window * 60 * 1000;
          live[window] = summarize(
            reports.filter((report) => report.reportedAt >= cutoff && report.reportedAt <= currentTime),
            currentTime,
          );
        }
        return {
          placeId: place.id,
          placeName: place.data().placeName ?? place.id,
          live,
          reports: reports.map(({ level, reportedAt }) => ({ level, at: new Date(reportedAt).toISOString() })),
        };
      }),
    );
    return {
      generatedAt: new Date(currentTime).toISOString(),
      windows,
      lookbackMinutes: lookback,
      places: results,
    };
  }

  return { saveBusynessReport, findBusyness, savePromptLog, findCapacity };
}
