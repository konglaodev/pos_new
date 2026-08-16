import { listMovements, listProducts, lowStockProducts } from "@/lib/queries";
import { requireShop } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { StockClient } from "./StockClient";

export const dynamic = "force-dynamic";

export default async function StockPage() {
  const user = await requireShop("stock.view");
  const shopId = user.shop.id;

  return (
    <StockClient
      products={await listProducts(shopId, { onlyActive: true })}
      movements={await listMovements(shopId, 80)}
      lowStock={await lowStockProducts(shopId)}
      canEdit={can(user.role, "stock.edit")}
      showMoney={can(user.role, "money.view")}
    />
  );
}
