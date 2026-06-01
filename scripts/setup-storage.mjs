/**
 * Create the private "gear-submissions" Storage bucket (idempotent).
 *   node --env-file=.env.local scripts/setup-storage.mjs
 */
import { createClient } from "@supabase/supabase-js";

const s = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false },
});

const BUCKET = "gear-submissions";
const { data: buckets, error } = await s.storage.listBuckets();
if (error) throw new Error(`listBuckets failed: ${error.message}`);

if (buckets.some((b) => b.name === BUCKET)) {
  console.log(`Bucket "${BUCKET}" already exists.`);
} else {
  const { error: createErr } = await s.storage.createBucket(BUCKET, {
    public: false,
    fileSizeLimit: "5MB",
    allowedMimeTypes: ["image/png", "image/jpeg", "image/webp"],
  });
  if (createErr) throw new Error(`createBucket failed: ${createErr.message}`);
  console.log(`Created private bucket "${BUCKET}".`);
}

process.exit(0);
