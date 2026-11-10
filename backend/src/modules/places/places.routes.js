import { Router } from "express";
import { getPlacesByName, getNearbyPlaces, getTopRatedCafes } from "./places.controller.js";

const router = Router();
router.get("/searchByName", getPlacesByName);
router.get("/nearby", getNearbyPlaces);
router.get("/top-rated-nearby", getTopRatedCafes);
export default router;
