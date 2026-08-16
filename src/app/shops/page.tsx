import { requireAuth } from "@/lib/auth";
import { listShops, shopStats } from "@/lib/shops";
import { isSyncConfigured } from "@/lib/sync/pg";
import { recentRuns } from "@/lib/sync/state";
import { SyncPanel } from "@/components/SyncPanel";
import { ShopsClient } from "./ShopsClient";

export const dynamic = "force-dynamic";

export default async function ShopsPage() {
  await requireAuth("shops.manage");
  const shops = listShops().map((shop) => ({ ...shop, stats: shopStats(shop) }));

  return (
    <div className="space-y-4">
      <ShopsClient shops={shops} />
      <SyncPanel configured={isSyncConfigured()} runs={recentRuns(10)} />
    </div>
  );
}
