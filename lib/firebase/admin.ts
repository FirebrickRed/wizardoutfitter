import "server-only";

import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

/**
 * Firebase Admin SDK singleton.
 *
 * This module is server-only (enforced by the `server-only` import above):
 * the service-account credentials must never reach the client bundle. It is
 * intentionally the *only* place in the app that talks to Firebase directly —
 * everything else goes through the gear repository (`@/lib/gear`), so swapping
 * Firebase for Supabase later means replacing the repository, not this file's
 * many callers.
 */

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing required environment variable "${name}". ` +
        `Add it to .env.local (see .env.example for the full list).`,
    );
  }
  return value;
}

function getApp(): App {
  const existing = getApps();
  if (existing.length > 0) return existing[0];

  return initializeApp({
    credential: cert({
      projectId: requireEnv("FIREBASE_PROJECT_ID"),
      clientEmail: requireEnv("FIREBASE_CLIENT_EMAIL"),
      // Private keys are stored single-line with literal "\n" sequences in
      // .env files; turn them back into real newlines for the SDK.
      privateKey: requireEnv("FIREBASE_PRIVATE_KEY").replace(/\\n/g, "\n"),
    }),
  });
}

let firestore: Firestore | undefined;

/** Lazily-initialized Firestore handle. Reused across requests in the same process. */
export function getFirestoreDb(): Firestore {
  if (!firestore) {
    firestore = getFirestore(getApp());
  }
  return firestore;
}
