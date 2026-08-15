import { requireApiShop } from "@/lib/auth";
import { buildTemplateWorkbook } from "@/lib/excel";
import { fail } from "@/lib/api";

export const dynamic = "force-dynamic";

const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export async function GET() {
  try {
    await requireApiShop("products.edit");
    const buffer = await buildTemplateWorkbook();

    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": XLSX_TYPE,
        "Content-Disposition": 'attachment; filename="pos-products-template.xlsx"',
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return fail(err);
  }
}
