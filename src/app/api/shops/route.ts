import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { allShopStats, createShop, listShops, type CreateShopInput } from "@/lib/shops";
import { passwordProblem } from "@/lib/password";
import { fail } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireApiUser("shops.manage");
    const shops = await listShops();
    const stats = await allShopStats();
    return NextResponse.json(
      shops.map((shop) => ({
        ...shop,
        stats: stats.get(shop.id) ?? { users: 0, products: 0, sales: 0, revenue: 0 },
      })),
    );
  } catch (err) {
    return fail(err);
  }
}

export async function POST(req: Request) {
  try {
    await requireApiUser("shops.manage");
    const body = (await req.json()) as Partial<CreateShopInput>;

    if (!body.code?.trim()) return fail("ກະລຸນາປ້ອນລະຫັດຮ້ານ");
    if (!body.name?.trim()) return fail("ກະລຸນາປ້ອນຊື່ຮ້ານ");
    if (!body.admin?.username?.trim()) return fail("ກະລຸນາປ້ອນຊື່ຜູ້ໃຊ້ຂອງຜູ້ດູແລຮ້ານ");

    const problem = passwordProblem(body.admin?.password ?? "");
    if (problem) return fail(problem);

    return NextResponse.json(
      await createShop({
        code: body.code,
        name: body.name,
        address: body.address,
        phone: body.phone,
        tax_id: body.tax_id,
        note: body.note,
        durationDays: Number(body.durationDays) || 30,
        seedDemo: body.seedDemo,
        admin: {
          username: body.admin.username,
          password: body.admin.password!,
          name: body.admin.name ?? "",
        },
      }),
      { status: 201 },
    );
  } catch (err) {
    return fail(err);
  }
}
