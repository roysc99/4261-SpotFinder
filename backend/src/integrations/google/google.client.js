import { config } from "../../config/env.js";

// Request only the fields used by our application
const fields = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.primaryType",
  "places.googleMapsUri",
  "places.location",
].join(",");

export async function queryPlacesByName({ name }) {
  return requestPlaces(config.googlePlaces.url, {
    textQuery: name,
    strictTypeFiltering: true,
    pageSize: 20,
  });
}

export async function queryNearbyPlaces({ latitude, longitude, primaryTypes = ["cafe", "coffee_shop", "library"] }) {
  return requestPlaces(config.googlePlaces.nearbyUrl, {
    includedPrimaryTypes: primaryTypes,
    maxResultCount: 20,
    rankPreference: "DISTANCE",
    locationRestriction: {
      circle: {
        center: { latitude, longitude },
        radius: 10000,
      },
    },
  });
}

export async function queryPlaceDetails(placeId) {
  return requestPlaces(`${config.googlePlaces.detailsUrl}/${encodeURIComponent(placeId)}`, undefined, true);
}

async function requestPlaces(url, body, singlePlace = false) {
  try {
    const response = await fetch(url, {
      method: singlePlace ? "GET" : "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": config.googlePlaces.apiKey,
        "X-Goog-FieldMask": singlePlace ? fields.replaceAll('places.', '') : fields,
      },
      body: singlePlace ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      throw new Error("Google Places request failed.");
    }

    const data = await response.json();
    return singlePlace ? data : data.places ?? [];
  } catch {
    throw Object.assign(
      new Error("Unable to retrieve places from Google Places."),
      { status: 502 },
    );
  }
}
