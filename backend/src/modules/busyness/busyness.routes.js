import { Router } from "express";
import { submitBusynessReport, getBusyness } from "./busyness.controller.js";

const router = Router();

router.post("/:placeId/submitBusynessReport", submitBusynessReport);
router.get("/:placeId/getBusyness", getBusyness);

export default router;
