import { createBusynessService } from "./busyness.service.js";
import { db } from "../../config/firebase.js";
import { flagsService } from "../config/config.routes.js";
import { resolveClientConfig } from "../config/flags.service.js";
import { anonymize, emitOpsEvent } from "../ops/events.js";

const { saveBusynessReport, findBusyness, savePromptLog } =
  createBusynessService(db);

async function clientConfig(uid) {
  return resolveClientConfig(uid, await flagsService.getFlags());
}

async function clientConfig(uid) {
  return resolveClientConfig(uid, await flagsService.getFlags());
}

export async function logBusynessPrompt(req, res) {
  const config = await clientConfig(req.user.uid);
  const result = await savePromptLog(req.user.uid, req.params.placeId, req.body ?? {}, config);
  if (result.created) {
    emitOpsEvent("prompt", {
      id: result.id,
      ...result.log,
      user: anonymize(req.user.uid),
      variants: config.variants,
    });
  }
  res.status(201).json({ data: { id: result.id } });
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
  emitOpsEvent("report", {
    id: report.id,
    placeId: report.placeId,
    placeName: report.placeName,
    level: report.level,
    user: anonymize(req.user.uid),
  });
  res.status(201).json({ data: report });
}

export async function getBusyness(req, res) {
  const { busynessExpirationMinutes } = await clientConfig(req.user.uid);
  const result = await findBusyness(req.params.placeId, req.query.timeZone, {
    expirationMinutes: busynessExpirationMinutes,
  });
  res.json({ data: result });
}
