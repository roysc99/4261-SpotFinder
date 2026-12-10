import { findPlacesByName, findNearbyPlaces, findTopRatedCafes } from './places.service.js';
import { db } from '../../config/firebase.js';
import { badRequest, text } from '../../utils/validation.js';

function coordinates({ latitude: lat, longitude: lng }) {
  const latitude = Number(lat);
  const longitude = Number(lng);
  if (typeof lat !== 'string' || !lat.trim() || typeof lng !== 'string' || !lng.trim()
    || !Number.isFinite(latitude) || Math.abs(latitude) > 90
    || !Number.isFinite(longitude) || Math.abs(longitude) > 180) {
    throw badRequest('Provide valid latitude and longitude coordinates.');
  }
  return { latitude, longitude };
}

export async function getTopRatedCafes(req, res) {
  const places = await findTopRatedCafes(coordinates(req.query), db);
  res.json({ data: places });
}

export async function getNearbyPlaces(req, res) {
  const places = await findNearbyPlaces(coordinates(req.query));
  res.json({
    data: places,
    meta: { count: places.length },
  });
}

export async function getPlacesByName(req, res) {
  const name = text(req.query.name, 'Place name', 100);
  const places = await findPlacesByName({ name });
  res.json({
    data: places,
    meta: {
      count: places.length,
      userSearch: name,
    },
  });
}
