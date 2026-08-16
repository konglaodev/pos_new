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
    const sale = await createSale(user.shop.id, {
      ...body,
      user_id: user.id,
      cashier: user.name,
    });

    // Allowlist the line-item fields rather than omitting cost_price, so a
    // column added to sale_items later can never leak to a till by default.
    const receipt = {
      ...sale,
      items: sale.items.map((item) => ({
        id: item.id,
        sku: item.sku,
        name: item.name,
        price: item.price,
        qty: item.qty,
        line_total: item.line_total,
      })),
    };

    return withCors(
      NextResponse.json(
        { sale: receipt, products: (await terminalCatalog(user.shop.id)).products },
        { status: 201 },
      ),
      req,
    );
  } catch (err) {
    return withCors(fail(err), req);
  }
}
