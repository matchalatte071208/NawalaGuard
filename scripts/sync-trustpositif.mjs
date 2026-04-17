// Script sync database TrustPositif ke Supabase
// Run: node scripts/sync-trustpositif.mjs

import { createClient } from "@supabase/supabase-js";
import fs from "node:fs/promises";
import fsSync from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load env vars
const envFile = await fs.readFile(path.join(__dirname, "..", ".env.local"), "utf-8");
const env = Object.fromEntries(
  envFile
    .split("\n")
    .filter((l) => l.includes("="))
    .map((l) => {
      const [k, ...v] = l.split("=");
      return [k.trim(), v.join("=").trim()];
    })
);

const supabase = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

const SOURCE_URL = "https://raw.githubusercontent.com/alsyundawy/TrustPositif/main/tlds-valid-domains_v2.txt";
const LOCAL_FILE = path.join(__dirname, "..", "data", "trustpositif.txt");
const BATCH_SIZE = 5000;

async function downloadLatest() {
  console.log("[1/3] Downloading TrustPositif database...");
  const res = await fetch(SOURCE_URL);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  await fs.mkdir(path.dirname(LOCAL_FILE), { recursive: true });
  await fs.writeFile(LOCAL_FILE, text);
  const size = (text.length / 1024 / 1024).toFixed(2);
  console.log(`    Downloaded ${size} MB`);
  return text;
}

async function parseDomains(text) {
  console.log("[2/3] Parsing domains...");
  const domains = new Set();
  for (const line of text.split("\n")) {
    const d = line.trim().toLowerCase();
    if (d && !d.startsWith("#")) domains.add(d);
  }
  console.log(`    Parsed ${domains.size.toLocaleString()} unique domains`);
  return [...domains];
}

async function uploadBatch(batch, retries = 3) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    const { error } = await supabase
      .from("trustpositif_domains")
      .upsert(
        batch.map((domain) => ({ domain })),
        { onConflict: "domain", ignoreDuplicates: true }
      );

    if (!error) return true;

    if (attempt < retries) {
      console.log(`    Retry ${attempt}/${retries}: ${error.message}`);
      await new Promise((r) => setTimeout(r, 2000 * attempt));
    } else {
      throw error;
    }
  }
  return false;
}

async function syncToSupabase(domains) {
  console.log("[3/3] Uploading to Supabase...");
  console.log(`    Total: ${domains.length.toLocaleString()} domains, batch size: ${BATCH_SIZE}`);
  console.log(`    Estimated batches: ${Math.ceil(domains.length / BATCH_SIZE)}`);
  console.log("");

  const startTime = Date.now();
  let uploaded = 0;
  let errors = 0;

  for (let i = 0; i < domains.length; i += BATCH_SIZE) {
    const batch = domains.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(domains.length / BATCH_SIZE);

    try {
      await uploadBatch(batch);
      uploaded += batch.length;

      const elapsed = ((Date.now() - startTime) / 1000).toFixed(0);
      const rate = Math.round(uploaded / Math.max(1, elapsed));
      const eta = Math.round((domains.length - uploaded) / Math.max(1, rate));
      const progress = ((uploaded / domains.length) * 100).toFixed(1);

      console.log(
        `    Batch ${batchNum}/${totalBatches} | ${uploaded.toLocaleString()}/${domains.length.toLocaleString()} (${progress}%) | ${rate}/s | ETA: ${eta}s`
      );
    } catch (err) {
      errors++;
      console.log(`\n    ⚠ Batch ${batchNum} failed: ${err.message}`);
    }
  }

  console.log("");
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`\n✓ Done in ${elapsed}s | Uploaded: ${uploaded.toLocaleString()} | Errors: ${errors}`);

  // Update metadata
  await supabase.from("trustpositif_meta").upsert({
    id: 1,
    last_synced: new Date().toISOString(),
    total_domains: uploaded,
    source_url: SOURCE_URL,
  });
}

// ═══ Main ═══
async function main() {
  try {
    let text;
    // Gunakan file local kalau ada dan baru (< 24 jam)
    try {
      const stat = await fs.stat(LOCAL_FILE);
      const ageMs = Date.now() - stat.mtimeMs;
      if (ageMs < 24 * 3600 * 1000) {
        console.log("[1/3] Using cached local file (< 24h)");
        text = await fs.readFile(LOCAL_FILE, "utf-8");
      } else {
        text = await downloadLatest();
      }
    } catch {
      text = await downloadLatest();
    }

    const domains = await parseDomains(text);
    await syncToSupabase(domains);

    console.log("\n✅ Sync selesai!");
    process.exit(0);
  } catch (err) {
    console.error("\n❌ Error:", err.message);
    process.exit(1);
  }
}

main();
