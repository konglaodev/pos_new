import { NextResponse } from "next/server";
import { deleteProduct, getProduct, updateProduct, type ProductInput } from "@/lib/queries";
import { requireApiShop } from "@/lib/auth";
import { fail } from "@/lib/api";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { shop } = await requireApiShop("products.view");
    const product = await getProduct(shop.id, Number((await params).id));
    if (!product) return fail("ບໍ່ພົບສິນຄ້ານີ້", 404);
    return NextResponse.json(product);
  } catch (err) {
    return fail(err);
  }
}

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { shop } = await requireApiShop("products.edit");
    const body = (await req.json()) as Partial<ProductInput>;
    const product = await updateProduct(shop.id, Number((await params).id), body);
    if (!product) return fail("ບໍ່ພົບສິນຄ້ານີ້", 404);
    return NextResponse.json(product);
  } catch (err) {
    return fail(err);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const { shop } = await requireApiShop("products.edit");
    const ok = await deleteProduct(shop.id, Number((await params).id));
    if (!ok) return fail("ບໍ່ພົບສິນຄ້ານີ້", 404);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return fail(err);
  }
}
