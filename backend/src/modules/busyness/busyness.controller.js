import { saveBusynessReport, findBusyness } from "./busyness.service.js";

export async function submitBusynessReport(req, res) {
  const { placeId } = req.params;
  const level = req.body?.level;

  if (!["quiet", "moderate", "busy"].includes(level)) {
    return res.status(400).json({
      error: { message: "level must be quiet, moderate, or busy." },
    });
  }

  const report = await saveBusynessReport({ placeId, level });
  res.status(201).json({ data: report });
}

export async function getBusyness(req, res) {
  const result = await findBusyness(req.params.placeId);
  res.json({ data: result });
}
