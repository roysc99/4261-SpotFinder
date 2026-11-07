import { createBusynessService } from "./busyness.service.js";
import { db } from "../../config/firebase.js";

const { saveBusynessReport, findBusyness } = createBusynessService(db);

export async function submitBusynessReport(req, res) {
  const { placeId } = req.params;
  const level = req.body?.level;

  if (!["quiet", "moderate", "busy"].includes(level)) {
    return res.status(400).json({
      error: { message: "level must be quiet, moderate, or busy." },
    });
  }

  const report = await saveBusynessReport({ placeId, level, userId: req.user.uid });
  res.status(201).json({ data: report });
}

export async function getBusyness(req, res) {
  const result = await findBusyness(req.params.placeId);
  res.json({ data: result });
}
