import { NextResponse } from "next/server";
import { destroyShopSessions, requireApiUser } from "@/lib/auth";
import { deleteShop, getShop, updateShop, type UpdateShopInput } from "@/lib/shops";
import { fail } from "@/lib/api";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    await requireApiUser("shops.manage");
    const shop = await getShop(Number((await params).id));
    if (!shop) return fail("ບໍ່ພົບຮ້ານນີ້", 404);
    return NextResponse.json(shop);
  } catch (err) {
    return fail(err);
  }
}

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    await requireApiUser("shops.manage");
    const body = (await req.json()) as UpdateShopInput;
    const shop = await updateShop(Number((await params).id), body);
    if (!shop) return fail("ບໍ່ພົບຮ້ານນີ້", 404);

    // Switching a shop off should take effect on tills that are already open.
    if (body.active === false) await destroyShopSessions(shop.id);

    return NextResponse.json(shop);
  } catch (err) {
    return fail(err);
  }
}

export async function DELETE(req: Request, { params }: Ctx) {
  try {
    await requireApiUser("shops.manage");
    const id = Number((await params).id);
    const shop = await getShop(id);
    if (!shop) return fail("ບໍ່ພົບຮ້ານນີ້", 404);

    // Deleting wipes a whole business's data, so the caller must echo the code back.
    const confirm = new URL(req.url).searchParams.get("confirm");
    if (confirm !== shop.code) return fail("ກະລຸນາພິມລະຫັດຮ້ານໃຫ້ຖືກຕ້ອງເພື່ອຢືນຢັນການລຶບ");

    await destroyShopSessions(id);
    await deleteShop(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return fail(err);
  }
}
