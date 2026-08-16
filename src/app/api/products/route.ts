import { NextResponse } from "next/server";
import { createProduct, listProducts, type ProductInput } from "@/lib/queries";
import { requireApiShop } from "@/lib/auth";
import { fail } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { shop } = await requireApiShop("products.view");
    const url = new URL(req.url);
    return NextResponse.json(
      await listProducts(shop.id, {
        q: url.searchParams.get("q") ?? undefined,
        onlyActive: url.searchParams.get("active") === "1",
      }),
    );
  } catch (err) {
    return fail(err);
  }
}

export async function POST(req: Request) {
  try {
    const { shop } = await requireApiShop("products.edit");
    const body = (await req.json()) as ProductInput;
    if (!body?.sku?.trim()) return fail("ກະລຸນາປ້ອນລະຫັດ/ບາໂຄດ");
    if (!body?.name?.trim()) return fail("ກະລຸນາປ້ອນຊື່ສິນຄ້າ");
    return NextResponse.json(await createProduct(shop.id, body), { status: 201 });
  } catch (err) {
    return fail(err);
  }
}
