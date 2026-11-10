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

async function requestPlaces(url, body) {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": config.googlePlaces.apiKey,
        "X-Goog-FieldMask": fields,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });

    if (response.status === 401 || response.status === 403) {
      throw Object.assign(new Error("Google Places access was denied."), {
        status: 502,
      });
    }
    if (response.status === 429 || response.status === 503) {
      throw Object.assign(
        new Error(
          "Google Places is unavailable or its quota has been exceeded",
        ),
        {
          status: 503,
        },
      );
    }
    if (response.status === 504) {
      throw Object.assign(new Error("Google Places timed out."), {
        status: 504,
      });
    }
    if (!response.ok) {
      throw Object.assign(
        new Error(`Google Places returned HTTP ${response.status}.`),
        { status: 502 },
      );
    }

    const data = await response.json();
    if (
      !data ||
      typeof data !== "object" ||
      Array.isArray(data) ||
      data.error ||
      (data.places !== undefined && !Array.isArray(data.places))
    ) {
      throw Object.assign(
        new Error("Google Places returned an invalid response."),
        { status: 502 },
      );
    }
    return data.places || [];
  } catch (error) {
    if ([502, 503, 504].includes(error.status)) throw error;
    throw Object.assign(
      new Error("Unable to retrieve places from Google Places."),
      { status: 502 },
    );
  }
}
