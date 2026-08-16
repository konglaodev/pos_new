import { NextResponse } from "next/server";
import { getSale } from "@/lib/queries";
import { requireApiShop } from "@/lib/auth";
import { fail } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { shop } = await requireApiShop("reports.view");
    const sale = await getSale(shop.id, Number((await params).id));
    if (!sale) return fail("ບໍ່ພົບໃບບິນນີ້", 404);
    return NextResponse.json(sale);
  } catch (err) {
    return fail(err);
  }
}
