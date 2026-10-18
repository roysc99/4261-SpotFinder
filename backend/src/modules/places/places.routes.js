import { Router } from "express";
import { getPlacesByName } from "./places.controller.js";

const router = Router();
router.get("/searchByName", getPlacesByName);
export default router;
