import { NextResponse } from "next/server";
import { requireApiShop } from "@/lib/auth";
import { createPaymentQr, listPaymentQr, reorderPaymentQr } from "@/lib/paymentQr";
import { fail } from "@/lib/api";

export const dynamic = "force-dynamic";

/** Sellers need the active codes to show at checkout; managers see them all. */
export async function GET(req: Request) {
  try {
    const user = await requireApiShop("sell");
    const onlyActive = new URL(req.url).searchParams.get("active") === "1";
    return NextResponse.json(await listPaymentQr(user.shop.id, onlyActive));
  } catch (err) {
    return fail(err);
  }
}

export async function POST(req: Request) {
  try {
    const { shop } = await requireApiShop("settings.manage");
    const body = (await req.json()) as {
      label?: string;
      image?: string;
      note?: string;
      active?: boolean;
      /** Reorder mode: a full list of ids in the new display order. */
      order?: number[];
    };

    if (Array.isArray(body.order)) {
      await reorderPaymentQr(shop.id, body.order);
      return NextResponse.json(await listPaymentQr(shop.id));
    }

    if (!body.label?.trim()) return fail("ກະລຸນາປ້ອນຊື່ QR");
    if (!body.image?.trim()) return fail("ກະລຸນາອັບໂຫຼດຮູບ QR");

    return NextResponse.json(
      await createPaymentQr(shop.id, {
        label: body.label,
        image: body.image,
        note: body.note,
        active: body.active,
      }),
      { status: 201 },
    );
  } catch (err) {
    return fail(err);
  }
}
