import { findPlacesByName } from "./places.service.js";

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
