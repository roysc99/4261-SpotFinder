import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { validId } from "../../utils/validation.js";

const EXPIRATION_CUTOFF = 60;
const REPORT_SCORES = { plenty: 0, few: 1, full: 2 };

export function createBusynessService(db) {
  async function saveBusynessReport({ placeId, level, userId }) {
    validId(placeId);
    const report = db
      .collection("places")
      .doc(placeId)
      .collection("busynessReports")
      .doc();
    const data = { placeId, level, userId, createdAt: FieldValue.serverTimestamp() };
    const batch = db.batch();
    batch.set(report, data);
    batch.set(db.collection('users').doc(userId).collection('reports').doc(report.id), data);
    await batch.commit();

    return { id: report.id, placeId, level, userId };
  }

  async function findBusyness(placeId) {
    validId(placeId);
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
      if (!Object.hasOwn(REPORT_SCORES, report.level)) continue;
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
      level = average < 0.5 ? "plenty" : average < 1.5 ? "few" : "full";
    }

    return {
      placeId,
      level,
      reportCount,
      latestReportAt:
        latestReportAt === null ? null : new Date(latestReportAt).toISOString(),
    };
  }

  return { saveBusynessReport, findBusyness };
}
