import { Router } from "express";
import { getPlacesByName, getNearbyPlaces } from "./places.controller.js";

const router = Router();
router.get("/searchByName", getPlacesByName);
router.get("/nearby", getNearbyPlaces);
export default router;
