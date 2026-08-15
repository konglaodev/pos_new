import { NextResponse } from "next/server";
import { requireApiShop } from "@/lib/auth";
import { createSale, type CheckoutInput } from "@/lib/queries";
import { terminalCatalog } from "@/lib/terminal";
import { preflight, withCors } from "@/lib/cors";
import { fail } from "@/lib/api";

export const dynamic = "force-dynamic";

export const OPTIONS = preflight;

/**
 * Ring up a sale from the till. Returns the receipt plus a refreshed catalogue,
 * so the tablet's stock figures are correct in one round trip instead of two.
 */
export async function POST(req: Request) {
  try {
    const user = await requireApiShop("sell");
    const body = (await req.json()) as CheckoutInput;

    // Cashier identity comes from the token, never from the request body.
    const sale = createSale(user.shop.code, {
      ...body,
      user_id: user.id,
      cashier: user.name,
    });

    // Cost prices must not reach a seller's device.
    const receipt = {
      ...sale,
      items: sale.items.map(({ cost_price: _cost, ...item }) => item),
    };

    return withCors(
      NextResponse.json(
        { sale: receipt, products: terminalCatalog(user.shop.code).products },
        { status: 201 },
      ),
      req,
    );
  } catch (err) {
    return withCors(fail(err), req);
  }
}
