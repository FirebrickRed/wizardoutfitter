/**
 * One-off: inspect gear collections to design filters.
 * Run: node --env-file=.env.local scripts/analyze-bonuses.mjs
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
const collections = ["Hats", "Boots", "Robes"];

const keyCounts = new Map();
const keyExamples = new Map();
const schools = new Set();
let totalDocs = 0;

for (const name of collections) {
  const snap = await db.collection(name).get();
  console.log(`${name}: ${snap.size} docs`);
  totalDocs += snap.size;
  snap.forEach((doc) => {
    const d = doc.data();
    if (d.School) schools.add(d.School);
    const bonuses = d.Bonuses ?? {};
    for (const [k, v] of Object.entries(bonuses)) {
      keyCounts.set(k, (keyCounts.get(k) ?? 0) + 1);
      if (!keyExamples.has(k)) keyExamples.set(k, v);
    }
  });
}

console.log(`\nTotal docs across gear collections: ${totalDocs}`);
console.log(`Schools seen: ${[...schools].sort().join(", ")}`);

console.log(`\n=== Bonus keys by frequency (key | count | example) ===`);
const sorted = [...keyCounts.entries()].sort((a, b) => b[1] - a[1]);
for (const [k, c] of sorted) {
  console.log(`${String(c).padStart(5)}  ${k}  →  ${JSON.stringify(keyExamples.get(k))}`);
}

process.exit(0);
