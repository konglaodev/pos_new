import { NextResponse } from "next/server";
import { createSale, listSales, type CheckoutInput } from "@/lib/queries";
import { requireApiShop } from "@/lib/auth";
import { fail } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { shop } = await requireApiShop("reports.view");
    const p = new URL(req.url).searchParams;
    return NextResponse.json(
      await listSales(shop.id, {
        from: p.get("from") ?? undefined,
        to: p.get("to") ?? undefined,
        limit: p.get("limit") ? Number(p.get("limit")) : undefined,
      }),
    );
  } catch (err) {
    return fail(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireApiShop("sell");
    const body = (await req.json()) as CheckoutInput;

    // The cashier comes from the session, never from the request body.
    return NextResponse.json(
      await createSale(user.shop.id, { ...body, user_id: user.id, cashier: user.name }),
      { status: 201 },
    );
  } catch (err) {
    return fail(err);
  }
}
