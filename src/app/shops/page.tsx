import { requireAuth } from "@/lib/auth";
import { listShops, shopStats } from "@/lib/shops";
import { ShopsClient } from "./ShopsClient";

export const dynamic = "force-dynamic";

export default async function ShopsPage() {
  await requireAuth("shops.manage");
  const shops = listShops().map((shop) => ({ ...shop, stats: shopStats(shop) }));
  return <ShopsClient shops={shops} />;
}
