/**
 * Push local shop data to the online mirror.
 *
 *   npm run sync            incremental — only what changed since last time
 *   npm run sync -- --full  re-push everything, ignoring watermarks
 *
 * Safe to run from cron; it exits non-zero on failure so a scheduler notices.
 */
import { closePool, isSyncConfigured } from "../src/lib/sync/pg";
import { pushAll } from "../src/lib/sync/push";
import { resetWatermarks } from "../src/lib/sync/state";

async function main() {
  if (!isSyncConfigured()) {
    console.error("DATABASE_URL is not set — nothing to sync to.");
    console.error("Add it to .env.local, e.g.");
    console.error("  DATABASE_URL=postgresql://user:pass@host:5432/pos_cloud");
    process.exit(2);
  }

  const full = process.argv.includes("--full");
  if (full) {
    console.log("[sync] full re-push requested; clearing watermarks");
    resetWatermarks();
  }

  const result = await pushAll({ full });

  if (!result.ok) {
    console.error(`[sync] FAILED after ${result.durationMs}ms: ${result.message}`);
    await closePool();
    process.exit(1);
  }

  if (result.retargeted) {
    console.log("[sync] mirror changed since last run — re-sent everything");
  }

  const summary = Object.entries(result.pushed)
    .map(([k, v]) => `${k}=${v}`)
    .join(" ");
  console.log(
    `[sync] ok in ${result.durationMs}ms · shops: ${result.shops.join(", ") || "none"}` +
      (summary ? `\n[sync] ${summary}` : "\n[sync] nothing new"),
  );

  await closePool();
}

main().catch(async (err) => {
  console.error("[sync] unexpected error:", err);
  await closePool().catch(() => {});
  process.exit(1);
});
