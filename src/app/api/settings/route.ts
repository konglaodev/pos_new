import { NextResponse } from "next/server";
import { requireApiShop } from "@/lib/auth";
import { updateShop } from "@/lib/shops";
import { isCurrencyCode } from "@/lib/currency";
import { fail } from "@/lib/api";

export const dynamic = "force-dynamic";

/**
 * Shop-level settings a shop admin/owner may change themselves.
 * Deliberately narrow: expiry and the on/off switch stay with the superadmin,
 * and the shop id always comes from the session so one shop can't edit another.
 */
export async function PATCH(req: Request) {
  try {
    const { shop } = await requireApiShop("settings.manage");
    const body = (await req.json()) as {
      currency?: string;
      name?: string;
      address?: string | null;
      phone?: string | null;
      tax_id?: string | null;
    };

    if (body.currency !== undefined && !isCurrencyCode(body.currency)) {
      return fail("ສະກຸນເງິນບໍ່ຖືກຕ້ອງ");
    }

    const updated = await updateShop(shop.id, {
      currency: body.currency,
      name: body.name,
      address: body.address,
      phone: body.phone,
      tax_id: body.tax_id,
    });
    if (!updated) return fail("ບໍ່ພົບຮ້ານນີ້", 404);

    return NextResponse.json(updated);
  } catch (err) {
    return fail(err);
  }
}
