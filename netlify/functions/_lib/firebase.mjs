import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

function getCredential() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (raw) {
    let serviceAccount;
    try {
      serviceAccount = JSON.parse(raw);
    } catch {
      throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON must contain valid JSON.");
    }
    return cert(serviceAccount);
  }

  // Local development: GOOGLE_APPLICATION_CREDENTIALS points to the
  // service-account JSON file stored outside the repository.
  return applicationDefault();
}

const app = getApps()[0] || initializeApp({ credential: getCredential() });

export const db = getFirestore(app);
