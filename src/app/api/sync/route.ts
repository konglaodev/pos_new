import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { isSyncConfigured } from "@/lib/sync/pg";
import { pushAll } from "@/lib/sync/push";
import { recentRuns, resetWatermarks } from "@/lib/sync/state";
import { fail } from "@/lib/api";

export const dynamic = "force-dynamic";
// Pushing every shop can outlast the default budget on a first full run.
export const maxDuration = 300;

/** Sync status and the recent run history. */
export async function GET() {
  try {
    await requireApiUser("shops.manage");
    return NextResponse.json({ configured: isSyncConfigured(), runs: recentRuns(10) });
  } catch (err) {
    return fail(err);
  }
}

/** Run a push now. Only the system operator can trigger it. */
export async function POST(req: Request) {
  try {
    await requireApiUser("shops.manage");
    if (!isSyncConfigured()) {
      return fail("ຍັງບໍ່ໄດ້ຕັ້ງຄ່າ DATABASE_URL — ເພີ່ມໃສ່ໄຟລ໌ .env.local ກ່ອນ");
    }

    const { full } = (await req.json().catch(() => ({}))) as { full?: boolean };
    if (full) resetWatermarks();

    const result = await pushAll({ full: !!full });
    // A failed sync is reported as data, not as an HTTP error: the UI shows the
    // reason, and nothing about the shop's own operation has gone wrong.
    return NextResponse.json(result);
  } catch (err) {
    return fail(err);
  }
}
