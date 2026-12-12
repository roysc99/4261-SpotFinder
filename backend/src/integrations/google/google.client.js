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

export async function queryPlacePhotos(placeId) {
  const place = await requestGoogle(`${config.googlePlaces.detailsUrl}/${encodeURIComponent(placeId)}`, {
    headers: { "X-Goog-FieldMask": "photos" },
  });
  const results = await Promise.allSettled((place.photos ?? []).map(async (photo) => {
    const image = await requestGoogle(`https://places.googleapis.com/v1/${photo.name}/media?maxWidthPx=1600&skipHttpRedirect=true`);
    const authorAttributions = (photo.authorAttributions ?? []).map((author) => ({
      displayName: author.displayName,
      uri: author.uri?.replace(/^\/\//, "https://"),
      photoUri: author.photoUri?.replace(/^\/\//, "https://"),
    }));
    return {
      id: photo.name,
      source: "google",
      placeId,
      userId: null,
      authorName: authorAttributions.map((author) => author.displayName).join(", ") || "Google Maps",
      authorAttributions,
      googleMapsUri: photo.googleMapsUri ?? null,
      imageUrl: image.photoUri,
      width: photo.widthPx,
      height: photo.heightPx,
      createdAt: null,
      canDelete: false,
    };
  }));
  return results.flatMap((result) => {
    if (result.status === "fulfilled") return [result.value];
    console.warn("Could not load a Google Places photo.", result.reason);
    return [];
  });
}

async function requestPlaces(url, body, singlePlace = false) {
  const data = await requestGoogle(url, {
    method: singlePlace ? "GET" : "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-FieldMask": singlePlace ? fields.replaceAll('places.', '') : fields,
    },
    body: singlePlace ? undefined : JSON.stringify(body),
  });
  return singlePlace ? data : data.places ?? [];
}

async function requestGoogle(url, options = {}) {
  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        "X-Goog-Api-Key": config.googlePlaces.apiKey,
        ...options.headers,
      },
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      throw new Error("Google Places request failed.");
    }

    return await response.json();
  } catch {
    throw Object.assign(
      new Error("Unable to retrieve places from Google Places."),
      { status: 502 },
    );
  }
}
