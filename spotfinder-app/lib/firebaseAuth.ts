import { getAuth } from 'firebase/auth';
import { getFirebaseApp } from './firebaseApp';

// Browser persistence is provided by Firebase automatically.
export function getFirebaseAuth() {
  return getAuth(getFirebaseApp());
}
