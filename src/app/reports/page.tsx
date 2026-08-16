import { dailyReport, listSales, topProducts } from "@/lib/queries";
import { requireShop } from "@/lib/auth";
import { listPaymentQr } from "@/lib/paymentQr";
import { ReportsClient } from "./ReportsClient";

export const dynamic = "force-dynamic";

export default async function ReportsPage({
  searchParams,
}: PageProps<"/reports">) {
  const user = await requireShop("reports.view");
  const shopId = user.shop.id;

  const sp = await searchParams;
  const pick = (key: string) => (typeof sp[key] === "string" ? (sp[key] as string) : undefined);

  const range = { from: pick("from"), to: pick("to") };

  return (
    <ReportsClient
      from={range.from ?? ""}
      to={range.to ?? ""}
      daily={await dailyReport(shopId, range)}
      sales={await listSales(shopId, { ...range, limit: 300 })}
      top={await topProducts(shopId, 8, range)}
      shop={user.shop}
      qrCodes={await listPaymentQr(shopId, true)}
    />
  );
}
