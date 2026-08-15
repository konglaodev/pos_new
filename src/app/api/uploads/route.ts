import { NextResponse } from "next/server";
import { saveUpload } from "@/lib/uploads";
import { requireApiShop } from "@/lib/auth";
import { fail } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const { shop } = await requireApiShop("products.edit");
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) return fail("ບໍ່ພົບໄຟລ໌ຮູບ");

    return NextResponse.json({ image: await saveUpload(shop.code, file) }, { status: 201 });
  } catch (err) {
    return fail(err instanceof Error ? err.message : err);
  }
}
