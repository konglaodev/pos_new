import { NextResponse } from "next/server";
import { listMovements, recordMovement } from "@/lib/queries";
import { requireApiShop } from "@/lib/auth";
import { fail } from "@/lib/api";
import type { MovementType } from "@/lib/types";

export const dynamic = "force-dynamic";

const TYPES: MovementType[] = ["in", "out", "adjust", "return"];

export async function GET(req: Request) {
  try {
    const { shop } = await requireApiShop("stock.view");
    const limit = Number(new URL(req.url).searchParams.get("limit") ?? 100);
    return NextResponse.json(await listMovements(shop.id, Number.isFinite(limit) ? limit : 100));
  } catch (err) {
    return fail(err);
  }
}

export async function POST(req: Request) {
  try {
    const { shop } = await requireApiShop("stock.edit");
    const body = (await req.json()) as {
      product_id?: number;
      type?: MovementType;
      qty?: number;
      note?: string;
    };

    if (!body.product_id) return fail("ກະລຸນາເລືອກສິນຄ້າ");
    if (!body.type || !TYPES.includes(body.type)) return fail("ປະເພດການເຄື່ອນໄຫວບໍ່ຖືກຕ້ອງ");
    if (typeof body.qty !== "number" || Number.isNaN(body.qty)) return fail("ກະລຸນາປ້ອນຈຳນວນ");

    const product = await recordMovement(shop.id, {
      product_id: body.product_id,
      type: body.type,
      qty: body.qty,
      note: body.note,
    });
    return NextResponse.json(product, { status: 201 });
  } catch (err) {
    return fail(err);
  }
}
