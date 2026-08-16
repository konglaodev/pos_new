import { requireShop } from "@/lib/auth";
import { listPaymentQr } from "@/lib/paymentQr";
import { SettingsClient } from "./SettingsClient";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireShop("settings.manage");
  return <SettingsClient shop={user.shop} qrCodes={await listPaymentQr(user.shop.id)} />;
}
