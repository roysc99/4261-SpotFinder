import { Router } from "express";
import { db } from "../../config/firebase.js";
import { createFlagsService, resolveClientConfig } from "./flags.service.js";

export const flagsService = createFlagsService(db);

const router = Router();

router.get("/", async (req, res) => {
  const flags = await flagsService.getFlags();
  res.json({ data: resolveClientConfig(req.user.uid, flags) });
});

export default router;
