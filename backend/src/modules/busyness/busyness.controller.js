import { createBusynessService } from "./busyness.service.js";
import { db } from "../../config/firebase.js";

const { saveBusynessReport, findBusyness, savePromptLog } =
  createBusynessService(db);

export async function logBusynessPrompt(req, res) {
  const result = await savePromptLog(
    req.user.uid,
    req.params.placeId,
    req.body,
  );
  res.status(201).json({ data: result });
}

export async function submitBusynessReport(req, res) {
  const report = await saveBusynessReport({
    placeId: req.params.placeId,
    placeName: req.body?.placeName,
    level: req.body?.level,
    userId: req.user.uid,
  });
  res.status(201).json({ data: report });
}

export async function getBusyness(req, res) {
  const result = await findBusyness(req.params.placeId, req.query.timeZone);
  res.json({ data: result });
}
