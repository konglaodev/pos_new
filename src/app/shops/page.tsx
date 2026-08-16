import { requireAuth } from "@/lib/auth";
import { allShopStats, listShops } from "@/lib/shops";
import { ShopsClient } from "./ShopsClient";

export const dynamic = "force-dynamic";

export default async function ShopsPage() {
  await requireAuth("shops.manage");

  const [shops, stats] = await Promise.all([listShops(), allShopStats()]);
  const rows = shops.map((shop) => ({
    ...shop,
    stats: stats.get(shop.id) ?? { users: 0, products: 0, sales: 0, revenue: 0 },
  }));

  return <ShopsClient shops={rows} />;
}
