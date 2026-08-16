import { NextResponse } from "next/server";
import { AuthError, createSession, login } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { terminalSession } from "@/lib/terminal";
import { preflight, withCors } from "@/lib/cors";
import { fail } from "@/lib/api";

export const dynamic = "force-dynamic";

export const OPTIONS = preflight;

/**
 * Sign a till into the tablet terminal. Returns a bearer token instead of
 * setting a cookie, because the terminal is served from a different origin.
 */
export async function POST(req: Request) {
  try {
    const { username, password } = (await req.json()) as {
      username?: string;
      password?: string;
    };
    if (!username?.trim() || !password) {
      return withCors(fail("ກະລຸນາປ້ອນຊື່ຜູ້ໃຊ້ ແລະ ລະຫັດຜ່ານ"), req);
    }

    const user = await login(username, password);

    // Only accounts that may actually sell can claim a till.
    if (!user.shop || !can(user.role, "sell")) {
      throw new AuthError(403, "ບັນຊີນີ້ໃຊ້ກັບເຄື່ອງຂາຍບໍ່ໄດ້");
    }
    if (user.shop.blocked) {
      throw new AuthError(
        403,
        user.shop.status === "expired"
          ? "ຮ້ານນີ້ໝົດອາຍຸການໃຊ້ງານແລ້ວ ກະລຸນາຕິດຕໍ່ຜູ້ໃຫ້ບໍລິການ"
          : "ຮ້ານນີ້ຖືກປິດການໃຊ້ງານຢູ່",
      );
    }

    const { token, maxAge } = await createSession(user.id);
    return withCors(
      NextResponse.json({
        token,
        expiresIn: maxAge,
        ...terminalSession(user as typeof user & { shop: NonNullable<typeof user.shop> }),
      }),
      req,
    );
  } catch (err) {
    return withCors(fail(err), req);
  }
}
