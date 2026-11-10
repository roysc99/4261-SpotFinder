import { loadEnvFile } from "node:process";

try {
  loadEnvFile();
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

export const config = {
  port: Number(process.env.PORT || 3000),
  googlePlaces: {
    apiKey: process.env.MAPS_API_KEY || "",
    url: "https://places.googleapis.com/v1/places:searchText",
    nearbyUrl: "https://places.googleapis.com/v1/places:searchNearby",
    detailsUrl: "https://places.googleapis.com/v1/places",
  },
};
