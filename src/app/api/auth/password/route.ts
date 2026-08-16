import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  SESSION_COOKIE,
  createSession,
  destroyUserSessions,
  requireApiUser,
  setPassword,
  verifyUserPassword,
} from "@/lib/auth";
import { passwordProblem } from "@/lib/password";
import { fail } from "@/lib/api";

export const dynamic = "force-dynamic";

/** Change your own password. */
export async function POST(req: Request) {
  try {
    const user = await requireApiUser();
    const { current, next } = (await req.json()) as { current?: string; next?: string };

    if (!current || !next) return fail("ກະລຸນາປ້ອນລະຫັດຜ່ານໃຫ້ຄົບ");
    if (!(await verifyUserPassword(user.id, current))) return fail("ລະຫັດຜ່ານປັດຈຸບັນບໍ່ຖືກຕ້ອງ");

    const problem = passwordProblem(next);
    if (problem) return fail(problem);

    await setPassword(user.id, next);

    // Drop every existing session, then re-issue one for this device so the
    // person changing the password isn't logged out of the till they're using.
    await destroyUserSessions(user.id);
    const { token, maxAge } = await createSession(user.id);
    (await cookies()).set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return fail(err);
  }
}
