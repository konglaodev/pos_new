import { listMovements, listProducts, lowStockProducts } from "@/lib/queries";
import { requireShop } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { StockClient } from "./StockClient";

export const dynamic = "force-dynamic";

export default async function StockPage() {
  const user = await requireShop("stock.view");
  const shop = user.shop.code;

  return (
    <StockClient
      products={listProducts(shop, { onlyActive: true })}
      movements={listMovements(shop, 80)}
      lowStock={lowStockProducts(shop)}
      canEdit={can(user.role, "stock.edit")}
      showMoney={can(user.role, "money.view")}
    />
  );
}
