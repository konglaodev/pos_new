import { getShopDb } from "./db";
import { createProduct, getProduct, listProducts, PosError, updateProduct } from "./queries";
import type { ImportRow } from "./excel";

export type RowAction = "create" | "update" | "error";

export type ReviewRow = ImportRow & {
  action: RowAction;
  errors: string[];
  /** Present when the SKU already exists, so the UI can show what changes. */
  current?: { name: string; price: number; stock: number; unit: string };
};

export type ImportReview = {
  rows: ReviewRow[];
  summary: { create: number; update: number; error: number; skippedBlank: number };
};

/**
 * Check every row against the live catalogue without writing anything.
 * The UI shows this first so nobody overwrites their catalogue by accident.
 */
export function reviewImport(shop: string, rows: ImportRow[], skippedBlank = 0): ImportReview {
  const bySku = new Map(listProducts(shop).map((p) => [p.sku.toLowerCase(), p]));
  const seen = new Map<string, number>();

  const reviewed: ReviewRow[] = rows.map((row) => {
    const errors: string[] = [];
    const sku = row.sku.trim();
    const key = sku.toLowerCase();
    const existing = key ? bySku.get(key) : undefined;

    if (!sku) errors.push("ຂາດບາໂຄດ");
    else if (seen.has(key)) errors.push(`ບາໂຄດຊ້ຳກັບແຖວທີ ${seen.get(key)}`);
    else seen.set(key, row.row);

    if (!row.name.trim() && !existing) errors.push("ຂາດຊື່ສິນຄ້າ");

    const checkNumber = (value: number | null, label: string, required: boolean) => {
      if (value === null) {
        if (required) errors.push(`ຂາດ${label}`);
        return;
      }
      if (Number.isNaN(value)) errors.push(`${label}ບໍ່ແມ່ນຕົວເລກ`);
      else if (value < 0) errors.push(`${label}ຕິດລົບບໍ່ໄດ້`);
    };

    // A new product needs a selling price; an update can leave it blank to keep the old one.
    checkNumber(row.price, "ລາຄາຂາຍ", !existing);
    checkNumber(row.cost_price, "ລາຄາຕົ້ນທຶນ", false);
    checkNumber(row.reorder_level, "ຈຸດເຕືອນ", false);
    checkNumber(row.stock, "ຈຳນວນ", false);

    return {
      ...row,
      sku,
      action: errors.length ? "error" : existing ? "update" : "create",
      errors,
      current: existing
        ? {
            name: existing.name,
            price: existing.price,
            stock: existing.stock,
            unit: existing.unit,
          }
        : undefined,
    };
  });

  return {
    rows: reviewed,
    summary: {
      create: reviewed.filter((r) => r.action === "create").length,
      update: reviewed.filter((r) => r.action === "update").length,
      error: reviewed.filter((r) => r.action === "error").length,
      skippedBlank,
    },
  };
}

export type ImportResult = {
  created: number;
  updated: number;
  stockAdjusted: number;
  skipped: number;
};

/**
 * Apply an already-reviewed import. Rows with errors are skipped rather than
 * failing the whole file, and the write happens in a single transaction so a
 * mid-file problem leaves the catalogue untouched.
 */
export function commitImport(shop: string, rows: ImportRow[], by: string): ImportResult {
  const db = getShopDb(shop);
  const review = reviewImport(shop, rows);
  const usable = review.rows.filter((r) => r.action !== "error");

  if (usable.length === 0) throw new PosError("ບໍ່ມີແຖວທີ່ນຳເຂົ້າໄດ້");

  const note = `ນຳເຂົ້າຈາກ Excel ໂດຍ ${by}`;
  const addMovement = db.prepare(
    "INSERT INTO stock_movements (product_id, type, qty, note) VALUES (?, ?, ?, ?)",
  );

  const result: ImportResult = {
    created: 0,
    updated: 0,
    stockAdjusted: 0,
    skipped: review.summary.error,
  };

  db.transaction(() => {
    for (const row of usable) {
      const payload = {
        sku: row.sku,
        name: row.name.trim() || row.current!.name,
        // undefined means "leave as-is"; only send fields the sheet actually had.
        category: row.category ?? undefined,
        unit: row.unit ?? undefined,
        cost_price: row.cost_price ?? undefined,
        price: row.price ?? undefined,
        reorder_level: row.reorder_level ?? undefined,
        description: row.description ?? undefined,
      };

      let productId: number;
      if (row.action === "create") {
        productId = createProduct(shop, { ...payload, price: row.price ?? 0 }).id;
        result.created++;
      } else {
        const existing = listProductBySku(shop, row.sku);
        if (!existing) continue;
        updateProduct(shop, existing.id, payload);
        productId = existing.id;
        result.updated++;
      }

      // The stock column is an absolute count, so record the difference.
      if (row.stock !== null && !Number.isNaN(row.stock)) {
        const currentStock = getProduct(shop, productId)?.stock ?? 0;
        const delta = row.stock - currentStock;
        if (delta !== 0) {
          addMovement.run(productId, row.action === "create" ? "in" : "adjust", delta, note);
          result.stockAdjusted++;
        }
      }
    }
  })();

  return result;
}

function listProductBySku(shop: string, sku: string) {
  return getShopDb(shop)
    .prepare("SELECT id FROM products WHERE sku = ? COLLATE NOCASE")
    .get(sku) as { id: number } | undefined;
}
