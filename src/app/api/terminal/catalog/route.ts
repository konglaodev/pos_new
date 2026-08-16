import { NextResponse } from "next/server";
import { requireApiShop } from "@/lib/auth";
import { terminalCatalog, terminalShop } from "@/lib/terminal";
import { preflight, withCors } from "@/lib/cors";
import { fail } from "@/lib/api";

export const dynamic = "force-dynamic";

export const OPTIONS = preflight;

/** Everything the till needs to render its grid: products, categories, shop. */
export async function GET(req: Request) {
  try {
    const user = await requireApiShop("sell");
    const { products, categories, qrCodes } = await terminalCatalog(user.shop.id);

    return withCors(
      NextResponse.json({ products, categories, qrCodes, shop: terminalShop(user.shop) }),
      req,
    );
  } catch (err) {
    return withCors(fail(err), req);
  }
}
