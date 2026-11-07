import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { readFileSync } from "node:fs";
import "./env.js";

// credentials are loaded from the file path in backend/.env
const serviceAccount = JSON.parse(
  readFileSync(process.env.FIREBASE_CREDENTIALS_PATH, "utf8"),
);

const app = initializeApp({
  credential: cert(serviceAccount),
});

export const db = getFirestore(app);
export const auth = getAuth(app);
