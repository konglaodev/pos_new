import { NextResponse } from "next/server";
import { requireApiShop } from "@/lib/auth";
import { deletePaymentQr, updatePaymentQr } from "@/lib/paymentQr";
import { fail } from "@/lib/api";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { shop } = await requireApiShop("settings.manage");
    const body = (await req.json()) as {
      label?: string;
      image?: string;
      note?: string | null;
      active?: boolean;
    };

    const qr = await updatePaymentQr(shop.id, Number((await params).id), body);
    if (!qr) return fail("ບໍ່ພົບ QR ນີ້", 404);
    return NextResponse.json(qr);
  } catch (err) {
    return fail(err);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const { shop } = await requireApiShop("settings.manage");
    if (!(await deletePaymentQr(shop.id, Number((await params).id)))) {
      return fail("ບໍ່ພົບ QR ນີ້", 404);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return fail(err);
  }
}
