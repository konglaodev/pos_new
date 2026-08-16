import { NextResponse } from "next/server";
import { createUser, listUsers, requireApiShop } from "@/lib/auth";
import { passwordProblem } from "@/lib/password";
import { ROLES, type ShopRole } from "@/lib/permissions";
import { fail } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { shop } = await requireApiShop("users.manage");
    return NextResponse.json(await listUsers(shop.id));
  } catch (err) {
    return fail(err);
  }
}

export async function POST(req: Request) {
  try {
    const { shop } = await requireApiShop("users.manage");
    const body = (await req.json()) as {
      username?: string;
      name?: string;
      role?: ShopRole;
      password?: string;
      active?: boolean;
    };

    if (!body.username?.trim()) return fail("ກະລຸນາປ້ອນຊື່ຜູ້ໃຊ້");
    if (!body.name?.trim()) return fail("ກະລຸນາປ້ອນຊື່-ນາມສະກຸນ");
    if (!body.role || !ROLES.includes(body.role)) return fail("ສິດການໃຊ້ງານບໍ່ຖືກຕ້ອງ");

    const problem = passwordProblem(body.password ?? "");
    if (problem) return fail(problem);

    return NextResponse.json(
      await createUser({
        username: body.username,
        name: body.name,
        role: body.role,
        password: body.password!,
        shopId: shop.id,
        active: body.active,
      }),
      { status: 201 },
    );
  } catch (err) {
    return fail(err);
  }
}
