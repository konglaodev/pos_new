import { dashboardSummary, listCategories, listProducts } from "@/lib/queries";
import { listPaymentQr } from "@/lib/paymentQr";
import { requireShop } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { SellClient } from "./SellClient";

export const dynamic = "force-dynamic";

export default async function SellPage() {
  const user = await requireShop("sell");
  const shopId = user.shop.id;
  const showMoney = can(user.role, "money.view");

  return (
    <SellClient
      products={await listProducts(shopId, { onlyActive: true })}
      categories={await listCategories(shopId)}
      summary={await dashboardSummary(shopId)}
      showMoney={showMoney}
      canSeeStockPage={can(user.role, "stock.view")}
      shop={user.shop}
      qrCodes={await listPaymentQr(shopId, true)}
    />
  );
}
