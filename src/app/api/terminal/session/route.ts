import { NextResponse } from "next/server";
import { destroySession, requireApiShop } from "@/lib/auth";
import { terminalSession } from "@/lib/terminal";
import { preflight, withCors } from "@/lib/cors";
import { fail } from "@/lib/api";

export const dynamic = "force-dynamic";

export const OPTIONS = preflight;

/** Confirm a stored token is still good, and refresh the shop's expiry info. */
export async function GET(req: Request) {
  try {
    const user = await requireApiShop("sell");
    return withCors(NextResponse.json(terminalSession(user)), req);
  } catch (err) {
    return withCors(fail(err), req);
  }
}

/** Sign the till out, invalidating its token server-side. */
export async function POST(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) await destroySession(auth.slice(7).trim());
  return withCors(NextResponse.json({ ok: true }), req);
}
