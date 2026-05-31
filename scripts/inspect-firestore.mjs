/**
 * One-off: inspect Firestore before the real migration.
 *   node --env-file=.env.local scripts/inspect-firestore.mjs
 * Uses cheap count() aggregations for collection sizes, and reads the small
 * BaseStats collection fully to design the base_stats table.
 */
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const app =
  getApps()[0] ??
  initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
    }),
  });

const db = getFirestore(app);

console.log("Collections (count via aggregation):");
for (const c of await db.listCollections()) {
  try {
    const snap = await c.count().get();
    console.log(`  ${c.id}: ${snap.data().count}`);
  } catch (e) {
    console.log(`  ${c.id}: count failed (${e.message})`);
  }
}

console.log("\nBaseStats documents:");
const bs = await db.collection("BaseStats").get();
bs.forEach((d) => {
  const data = d.data();
  console.log(`\n  [${d.id}] keys: ${Object.keys(data).join(", ")}`);
  console.log(`    ${JSON.stringify(data).slice(0, 600)}`);
});

process.exit(0);
