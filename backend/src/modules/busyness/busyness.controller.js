import { createBusynessService } from "./busyness.service.js";
import { db } from "../../config/firebase.js";

const { saveBusynessReport, findBusyness, savePromptLog } = createBusynessService(db);

export async function logBusynessPrompt(req, res) {
  const result = await savePromptLog(req.user.uid, req.params.placeId, req.body ?? {});
  res.status(201).json({ data: result });
}

export async function submitBusynessReport(req, res) {
  const { placeId } = req.params;
  const level = req.body?.level;

  if (!["plenty", "few", "full"].includes(level)) {
    return res.status(400).json({
      error: { message: "level must be plenty, few, or full." },
    });
  }

  const report = await saveBusynessReport({ placeId, placeName: req.body?.placeName, level, userId: req.user.uid });
  res.status(201).json({ data: report });
}

export async function getBusyness(req, res) {
  const result = await findBusyness(req.params.placeId, req.query.timeZone);
  res.json({ data: result });
}
