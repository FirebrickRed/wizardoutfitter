/**
 * Standalone Firebase connectivity check.
 *
 * Run AFTER filling in .env.local:
 *   npm run check:firebase
 *
 * It verifies the Admin credentials work, lists your top-level collections,
 * and prints a couple of sample documents from each so you can confirm the
 * data model (one collection per gear category, e.g. `Hats`, `Boots`).
 */
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

function requireEnv(name) {
  const v = process.env[name];
  if (!v) {
    console.error(`\n❌ Missing ${name}. Fill in .env.local first.\n`);
    process.exit(1);
  }
  return v;
}

const app =
  getApps()[0] ??
  initializeApp({
    credential: cert({
      projectId: requireEnv("FIREBASE_PROJECT_ID"),
      clientEmail: requireEnv("FIREBASE_CLIENT_EMAIL"),
      privateKey: requireEnv("FIREBASE_PRIVATE_KEY").replace(/\\n/g, "\n"),
    }),
  });

const db = getFirestore(app);

const collections = await db.listCollections();
console.log(
  `\n✅ Connected. Top-level collections: ${
    collections.map((c) => c.id).join(", ") || "(none)"
  }`,
);

for (const collection of collections) {
  const snapshot = await collection.limit(2).get();
  console.log(`\n"${collection.id}" — sample documents (${snapshot.size} shown):`);
  snapshot.forEach((doc) => {
    const data = doc.data();
    console.log(`  • ${doc.id}: Name=${data.Name ?? "?"} Type=${data.Type ?? "?"}`);
  });
}

process.exit(0);
