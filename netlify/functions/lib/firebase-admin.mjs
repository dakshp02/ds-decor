import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

let app;

function initializeFirebaseAdmin() {
  if (app) return app;

  const existing = getApps();
  if (existing.length) {
    app = existing[0];
    return app;
  }

  const rawCredentials = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!rawCredentials) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is not configured.");
  }

  let serviceAccount;
  try {
    serviceAccount = JSON.parse(rawCredentials);
  } catch {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON must contain valid JSON.");
  }

  if (
    !serviceAccount.project_id ||
    !serviceAccount.client_email ||
    !serviceAccount.private_key
  ) {
    throw new Error("Firebase service-account JSON is missing required fields.");
  }

  serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, "\n");

  app = initializeApp({
    credential: cert(serviceAccount),
    projectId: serviceAccount.project_id
  });

  return app;
}

export function getAdminAuth() {
  return getAuth(initializeFirebaseAdmin());
}

export function getAdminDb() {
  return getFirestore(initializeFirebaseAdmin());
}
