import { Router } from "express";
import { submitBusynessReport, getBusyness, logBusynessPrompt } from "./busyness.controller.js";

const router = Router();

router.post("/:placeId/submitBusynessReport", submitBusynessReport);
router.post("/:placeId/promptLogs", logBusynessPrompt);
router.get("/:placeId/getBusyness", getBusyness);

export default router;
