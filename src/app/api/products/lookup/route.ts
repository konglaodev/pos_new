import { NextResponse } from "next/server";
import { findProductByCode, listProducts } from "@/lib/queries";
import { requireApiShop } from "@/lib/auth";
import { fail } from "@/lib/api";

export const dynamic = "force-dynamic";

/**
 * Barcode-scanner endpoint. An exact SKU match wins; otherwise fall back to a
 * name search so a typed query still finds something.
 * Gated on "sell" — a cashier needs this even without product-list access.
 */
export async function GET(req: Request) {
  try {
    const { shop } = await requireApiShop("sell");

    const code = (new URL(req.url).searchParams.get("code") ?? "").trim();
    if (!code) return fail("ກະລຸນາປ້ອນລະຫັດ");

    const exact = await findProductByCode(shop.id, code);
    if (exact) return NextResponse.json({ match: exact, candidates: [] });

    const candidates = (await listProducts(shop.id, { q: code, onlyActive: true })).slice(0, 10);
    if (candidates.length === 1) return NextResponse.json({ match: candidates[0], candidates: [] });
    if (candidates.length === 0) return fail(`ບໍ່ພົບສິນຄ້າ "${code}"`, 404);
    return NextResponse.json({ match: null, candidates });
  } catch (err) {
    return fail(err);
  }
}
