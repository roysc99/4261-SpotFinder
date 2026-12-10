import { json, Router } from "express";
import { Timestamp } from "firebase-admin/firestore";
import { db } from "../../config/firebase.js";
import { createBusynessService, EXPIRATION_CUTOFF } from "../busyness/busyness.service.js";
import { flagsService } from "../config/config.routes.js";
import { anonymize, emitOpsEvent, opsEvents } from "./events.js";
import { requestMetrics } from "./metrics.js";

const { findCapacity } = createBusynessService(db);
const MAX_PROMPT_ROWS = 5000;

const router = Router();
router.use(json());

router.get("/capacity", async (req, res) => {
  const flags = await flagsService.getFlags();
  const experiment = flags.experiments.expirationWindow;
  const windows = [...new Set([experiment.control, ...(experiment.enabled ? [experiment.treatment] : [])])];
  res.json({ data: { ...(await findCapacity({ windows })), defaultWindow: experiment.control ?? EXPIRATION_CUTOFF } });
});

router.get("/prompts", async (req, res) => {
  const days = Math.min(Math.max(Number.parseInt(req.query.days, 10) || 7, 1), 30);
  const since = Timestamp.fromMillis(Date.now() - days * 24 * 60 * 60 * 1000);
  const snapshot = await db
    .collection("promptLogs")
    .where("createdAt", ">=", since)
    .orderBy("createdAt", "desc")
    .limit(MAX_PROMPT_ROWS)
    .get();

  const placeIds = [...new Set(snapshot.docs.map((doc) => doc.data().placeId).filter(Boolean))];
  const places = placeIds.length
    ? await db.getAll(...placeIds.map((id) => db.collection("places").doc(id)))
    : [];
  const placeNames = Object.fromEntries(places.map((doc) => [doc.id, doc.data()?.placeName ?? doc.id]));

  const rows = snapshot.docs.map((doc) => {
    const data = doc.data();
    return {
      id: doc.id,
      user: anonymize(data.userId),
      placeId: data.placeId,
      placeName: placeNames[data.placeId] ?? data.placeId,
      outcome: data.outcome,
      responseTimeMs: data.responseTimeMs ?? null,
      timeVisibleMs: data.timeVisibleMs ?? null,
      timeoutMs: data.timeoutMs ?? null,
      shownAt: data.shownAt?.toDate?.().toISOString() ?? null,
      endedAt: data.endedAt?.toDate?.().toISOString() ?? null,
      localHour: data.localHour ?? null,
      dayOfWeek: data.dayOfWeek ?? null,
      variants: data.variants ?? null,
      promptDelayMs: data.promptDelayMs ?? null,
    };
  });

  let lastPromptAt = rows[0]?.shownAt ?? null;
  if (!lastPromptAt) {
    const latest = await db.collection("promptLogs").orderBy("createdAt", "desc").limit(1).get();
    lastPromptAt = latest.docs[0]?.data().shownAt?.toDate?.().toISOString() ?? null;
  }
  res.json({ data: { days, truncated: rows.length === MAX_PROMPT_ROWS, lastPromptAt, rows } });
});

router.get("/metrics", (req, res) => {
  res.json({ data: requestMetrics.summary(Number(req.query.minutes) || 60) });
});

router.get("/flags", async (req, res) => {
  res.json({ data: await flagsService.getFlagsWithMeta() });
});

router.put("/flags", async (req, res) => {
  const flags = await flagsService.updateFlags(req.body?.flags, req.body?.note);
  emitOpsEvent("flags", { flags, note: typeof req.body?.note === "string" ? req.body.note.slice(0, 200) : "" });
  res.json({ data: await flagsService.getFlagsWithMeta() });
});

router.get("/stream", (req, res) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.write("retry: 3000\n\n");
  const send = (event) => res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
  send({ type: "hello", at: new Date().toISOString() });
  opsEvents.on("event", send);
  const heartbeat = setInterval(() => res.write(": ping\n\n"), 20_000);
  req.on("close", () => {
    clearInterval(heartbeat);
    opsEvents.off("event", send);
  });
});

export default router;
