import { dashboardSummary, listCategories, listProducts } from "@/lib/queries";
import { listPaymentQr } from "@/lib/paymentQr";
import { requireShop } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { SellClient } from "./SellClient";

export const dynamic = "force-dynamic";

export default async function SellPage() {
  const user = await requireShop("sell");
  const shop = user.shop.code;
  const showMoney = can(user.role, "money.view");

  return (
    <SellClient
      products={listProducts(shop, { onlyActive: true })}
      categories={listCategories(shop)}
      summary={dashboardSummary(shop)}
      showMoney={showMoney}
      canSeeStockPage={can(user.role, "stock.view")}
      shop={user.shop}
      qrCodes={listPaymentQr(shop, true)}
    />
  );
}
