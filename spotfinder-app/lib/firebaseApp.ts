import { getApp, getApps, initializeApp } from 'firebase/app';

export function getFirebaseApp() {
  const config = {
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  };
  if (!config.apiKey || !config.projectId || !config.appId) {
    throw new Error('Add your Firebase web app configuration to spotfinder-app/.env to enable accounts. See README.md.');
  }
  return getApps().length ? getApp() : initializeApp(config);
}
