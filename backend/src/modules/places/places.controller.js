import { findPlacesByName, findNearbyPlaces } from "./places.service.js";

export async function getNearbyPlaces(req, res) {
  const { latitude: lat, longitude: lng } = req.query;
  if (
    typeof lat !== "string" ||
    !lat.trim() ||
    typeof lng !== "string" ||
    !lng.trim()
  ) {
    return res.status(400).json({
      error: {
        message: "Provide latitude and longitude as numbers.",
      },
    });
  }

  const latitude = Number(lat);
  const longitude = Number(lng);

  const places = await findNearbyPlaces({ latitude, longitude });
  res.json({
    data: places,
    meta: { count: places.length },
  });
}

export async function getPlacesByName(req, res) {
  const value = req.query.name;
  if (typeof value !== "string" || !value.trim() || value.trim().length > 100) {
    throw Object.assign(
      new Error("name is required and must be between 1 and 100 characters."),
      { status: 400 },
    );
  }
  const name = value.trim();
  const places = await findPlacesByName({ name });
  res.json({
    data: places,
    meta: {
      count: places.length,
      userSearch: name,
    },
  });
}
