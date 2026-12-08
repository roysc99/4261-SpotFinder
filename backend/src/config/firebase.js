import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { getStorage } from "firebase-admin/storage";
import { readFileSync } from "node:fs";
import "./env.js";

// The environment supplies a local credentials path or a Render secret-file path.
const serviceAccount = JSON.parse(
  readFileSync(process.env.FIREBASE_CREDENTIALS_PATH, "utf8"),
);

const app = initializeApp({
  credential: cert(serviceAccount),
});

export const db = getFirestore(app);
export const auth = getAuth(app);

export function getPhotoBucket() {
  const name = process.env.FIREBASE_STORAGE_BUCKET?.trim()
    .replace(/^gs:\/\//, "").replace(/\/+$/, "");
  if (!name || !/^[a-z0-9][a-z0-9._-]+[a-z0-9]$/.test(name)) {
    throw Object.assign(new Error("Photo uploads are not available yet. Please try again later."), { status: 503 });
  }
  return getStorage(app).bucket(name);
}
