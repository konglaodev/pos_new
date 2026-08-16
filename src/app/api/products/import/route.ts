import { NextResponse } from "next/server";
import { requireApiShop } from "@/lib/auth";
import { ImportError, MAX_IMPORT_ROWS, parseProductWorkbook } from "@/lib/excel";
import { commitImport, reviewImport } from "@/lib/importProducts";
import type { ImportRow } from "@/lib/excel";
import { fail } from "@/lib/api";

export const dynamic = "force-dynamic";
// A large sheet can outlast the default serverless budget.
export const maxDuration = 60;

const MAX_FILE_BYTES = 5 * 1024 * 1024;

/**
 * Two modes:
 *  - multipart with a `file`  -> parse + validate, return a preview (writes nothing)
 *  - JSON with `rows`         -> commit a preview the user has confirmed
 */
export async function POST(req: Request) {
  try {
    const user = await requireApiShop("products.edit");
    const contentType = req.headers.get("content-type") ?? "";

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File) || file.size === 0) return fail("ບໍ່ພົບໄຟລ໌");
      if (file.size > MAX_FILE_BYTES) return fail("ໄຟລ໌ໃຫຍ່ເກີນໄປ (ສູງສຸດ 5MB)");

      const name = file.name.toLowerCase();
      if (!name.endsWith(".xlsx") && !name.endsWith(".csv")) {
        return fail("ຮອງຮັບສະເພາະໄຟລ໌ .xlsx ແລະ .csv");
      }

      const { rows, skippedBlank } = await parseProductWorkbook(
        await file.arrayBuffer(),
        file.name,
      );
      return NextResponse.json(await reviewImport(user.shop.id, rows, skippedBlank));
    }

    const body = (await req.json()) as { rows?: ImportRow[] };
    if (!Array.isArray(body.rows) || body.rows.length === 0) return fail("ບໍ່ມີຂໍ້ມູນທີ່ຈະນຳເຂົ້າ");
    if (body.rows.length > MAX_IMPORT_ROWS)
      return fail(`ນຳເຂົ້າໄດ້ສູງສຸດ ${MAX_IMPORT_ROWS} ແຖວຕໍ່ຄັ້ງ`);

    return NextResponse.json(await commitImport(user.shop.id, body.rows, user.name));
  } catch (err) {
    if (err instanceof ImportError) return fail(err.message);
    return fail(err);
  }
}
