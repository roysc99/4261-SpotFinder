import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { db } from "../../config/firebase.js";

const EXPIRATION_CUTOFF = 60;
const REPORT_SCORES = { quiet: 0, moderate: 1, busy: 2 };

export async function saveBusynessReport({ placeId, level }) {
  if (typeof placeId !== "string" || !placeId.trim()) {
    throw Object.assign(new Error("A valid placeId is required."), {
      status: 400,
    });
  }
  const report = await db
    .collection("places")
    .doc(placeId)
    .collection("busynessReports")
    .add({
      level,
      createdAt: FieldValue.serverTimestamp(),
    });

  return { id: report.id, placeId, level };
}

export async function findBusyness(placeId) {
  if (typeof placeId !== "string" || !placeId.trim()) {
    throw Object.assign(new Error("A valid placeId is required."), {
      status: 400,
    });
  }
  const cutoff = Timestamp.fromMillis(
    Date.now() - EXPIRATION_CUTOFF * 60 * 1000,
  );
  const snapshot = await db
    .collection("places")
    .doc(placeId)
    .collection("busynessReports")
    .where("createdAt", ">=", cutoff)
    .get();

  let totalScore = 0;
  let reportCount = 0;
  let latestReportAt = null;

  for (const document of snapshot.docs) {
    const report = document.data();
    totalScore += REPORT_SCORES[report.level];
    reportCount++;
    const reportedAt = report.createdAt.toMillis();
    if (latestReportAt === null || reportedAt > latestReportAt) {
      latestReportAt = reportedAt;
    }
  }

  let level = "unknown";
  if (reportCount > 0) {
    const average = totalScore / reportCount;
    level = average < 0.5 ? "quiet" : average < 1.5 ? "moderate" : "busy";
  }

  return {
    placeId,
    level,
    reportCount,
    latestReportAt:
      latestReportAt === null ? null : new Date(latestReportAt).toISOString(),
  };
}
