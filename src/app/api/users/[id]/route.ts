import { NextResponse } from "next/server";
import {
  AuthError,
  deleteUser,
  destroyUserSessions,
  getUser,
  requireApiShop,
  updateUser,
} from "@/lib/auth";
import { passwordProblem } from "@/lib/password";
import { ROLES, type ShopRole } from "@/lib/permissions";
import { fail } from "@/lib/api";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/** A shop admin may only ever touch accounts belonging to their own shop. */
async function inSameShop(userId: number, shopId: number): Promise<boolean> {
  return (await getUser(userId))?.shop_id === shopId;
}

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { shop } = await requireApiShop("users.manage");
    const user = await getUser(Number((await params).id));
    if (user && user.shop_id !== shop.id) return fail("ບໍ່ພົບຜູ້ໃຊ້ນີ້", 404);
    if (!user) return fail("ບໍ່ພົບຜູ້ໃຊ້ນີ້", 404);
    return NextResponse.json(user);
  } catch (err) {
    return fail(err);
  }
}

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const me = await requireApiShop("users.manage");
    const id = Number((await params).id);
    if (!(await inSameShop(id, me.shop.id))) return fail("ບໍ່ພົບຜູ້ໃຊ້ນີ້", 404);
    const body = (await req.json()) as {
      username?: string;
      name?: string;
      role?: ShopRole;
      active?: boolean;
      password?: string;
    };

    if (body.role && !ROLES.includes(body.role)) return fail("ສິດການໃຊ້ງານບໍ່ຖືກຕ້ອງ");
    if (body.password) {
      const problem = passwordProblem(body.password);
      if (problem) return fail(problem);
    }

    // Guard against an admin locking themselves out mid-session.
    if (id === me.id && body.active === false) return fail("ບໍ່ສາມາດປິດບັນຊີຂອງຕົນເອງໄດ້");
    if (id === me.id && body.role && body.role !== me.role)
      return fail("ບໍ່ສາມາດປ່ຽນສິດຂອງຕົນເອງໄດ້");

    const user = await updateUser(id, body);
    if (!user) return fail("ບໍ່ພົບຜູ້ໃຊ້ນີ້", 404);

    // A reset password or a disabled account must not leave a live session behind.
    if (body.password || body.active === false) await destroyUserSessions(id);

    return NextResponse.json(user);
  } catch (err) {
    return fail(err);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const me = await requireApiShop("users.manage");
    const id = Number((await params).id);
    if (!(await inSameShop(id, me.shop.id))) return fail("ບໍ່ພົບຜູ້ໃຊ້ນີ້", 404);
    if (id === me.id) throw new AuthError(400, "ບໍ່ສາມາດລຶບບັນຊີຂອງຕົນເອງໄດ້");

    if (!(await deleteUser(id))) return fail("ບໍ່ພົບຜູ້ໃຊ້ນີ້", 404);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return fail(err);
  }
}
