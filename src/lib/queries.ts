import { getShopDb } from "./db";
import { deleteUpload } from "./uploads";
import type {
  DailyReportRow,
  MovementType,
  Product,
  Sale,
  SaleItem,
  SaleWithItems,
  StockMovement,
} from "./types";

/** products joined with their derived stock level. */
const PRODUCT_SELECT = `
  SELECT p.*, COALESCE(m.total, 0) AS stock
  FROM products p
  LEFT JOIN (
    SELECT product_id, SUM(qty) AS total FROM stock_movements GROUP BY product_id
  ) m ON m.product_id = p.id
`;

export type ProductInput = {
  sku: string;
  name: string;
  category?: string | null;
  unit?: string;
  cost_price?: number;
  price?: number;
  reorder_level?: number;
  description?: string | null;
  image?: string | null;
  active?: boolean;
};

/* ------------------------------- products ------------------------------- */

export function listProducts(shop: string, opts: { q?: string; onlyActive?: boolean } = {}): Product[] {
  const db = getShopDb(shop);
  const where: string[] = [];
  const params: unknown[] = [];

  if (opts.onlyActive) where.push("p.active = 1");
  if (opts.q) {
    where.push("(p.name LIKE ? OR p.sku LIKE ? OR IFNULL(p.category,'') LIKE ?)");
    const like = `%${opts.q}%`;
    params.push(like, like, like);
  }

  const sql = `${PRODUCT_SELECT} ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY p.name COLLATE NOCASE`;
  return db.prepare(sql).all(...params) as Product[];
}

export function getProduct(shop: string, id: number): Product | undefined {
  return getShopDb(shop).prepare(`${PRODUCT_SELECT} WHERE p.id = ?`).get(id) as Product | undefined;
}

/** Barcode / SKU lookup for the scanner field. */
export function findProductByCode(shop: string, code: string): Product | undefined {
  return getShopDb(shop)
    .prepare(`${PRODUCT_SELECT} WHERE p.sku = ? AND p.active = 1`)
    .get(code.trim()) as Product | undefined;
}

export function createProduct(shop: string, input: ProductInput): Product {
  const db = getShopDb(shop);
  const res = db
    .prepare(
      `INSERT INTO products (sku, name, category, unit, cost_price, price, reorder_level, description, image, active)
       VALUES (@sku, @name, @category, @unit, @cost_price, @price, @reorder_level, @description, @image, @active)`,
    )
    .run({
      sku: input.sku.trim(),
      name: input.name.trim(),
      category: input.category?.trim() || null,
      unit: input.unit?.trim() || "ອັນ",
      cost_price: input.cost_price ?? 0,
      price: input.price ?? 0,
      reorder_level: input.reorder_level ?? 0,
      description: input.description?.trim() || null,
      image: input.image?.trim() || null,
      active: input.active === false ? 0 : 1,
    });
  return getProduct(shop, res.lastInsertRowid as number)!;
}

export function updateProduct(shop: string, id: number, input: Partial<ProductInput>): Product | undefined {
  const db = getShopDb(shop);
  const current = getProduct(shop, id);
  if (!current) return undefined;

  const image = input.image !== undefined ? input.image?.trim() || null : current.image;

  db.prepare(
    `UPDATE products SET
       sku = @sku, name = @name, category = @category, unit = @unit,
       cost_price = @cost_price, price = @price, reorder_level = @reorder_level,
       description = @description, image = @image, active = @active,
       updated_at = datetime('now','localtime')
     WHERE id = @id`,
  ).run({
    id,
    sku: (input.sku ?? current.sku).trim(),
    name: (input.name ?? current.name).trim(),
    category: input.category !== undefined ? input.category?.trim() || null : current.category,
    unit: (input.unit ?? current.unit).trim() || "ອັນ",
    cost_price: input.cost_price ?? current.cost_price,
    price: input.price ?? current.price,
    reorder_level: input.reorder_level ?? current.reorder_level,
    description:
      input.description !== undefined ? input.description?.trim() || null : current.description,
    image,
    active: input.active === undefined ? current.active : input.active ? 1 : 0,
  });

  // The old photo is unreachable once the row no longer points at it.
  if (current.image && current.image !== image) deleteUpload(shop, current.image);

  return getProduct(shop, id);
}

export function deleteProduct(shop: string, id: number): boolean {
  const db = getShopDb(shop);
  const product = getProduct(shop, id);
  if (!product) return false;

  const sold = db
    .prepare("SELECT COUNT(*) AS n FROM sale_items WHERE product_id = ?")
    .get(id) as { n: number };

  // Keep history intact: products that have been sold are archived, not removed.
  if (sold.n > 0) {
    db.prepare(
      "UPDATE products SET active = 0, updated_at = datetime('now','localtime') WHERE id = ?",
    ).run(id);
    return true;
  }

  const removed = db.prepare("DELETE FROM products WHERE id = ?").run(id).changes > 0;
  if (removed) deleteUpload(shop, product.image);
  return removed;
}

export function listCategories(shop: string): string[] {
  const rows = getShopDb(shop)
    .prepare(
      "SELECT DISTINCT category FROM products WHERE category IS NOT NULL AND category <> '' ORDER BY category COLLATE NOCASE",
    )
    .all() as Array<{ category: string }>;
  return rows.map((r) => r.category);
}

/* --------------------------------- stock -------------------------------- */

export function listMovements(shop: string, limit = 100): StockMovement[] {
  return getShopDb(shop)
    .prepare(
      `SELECT m.*, p.sku, p.name, p.unit
       FROM stock_movements m
       JOIN products p ON p.id = m.product_id
       ORDER BY m.id DESC
       LIMIT ?`,
    )
    .all(limit) as StockMovement[];
}

/**
 * Record a stock movement.
 * `in`/`return` add, `out` removes, `adjust` sets the level to an absolute count.
 */
export function recordMovement(shop: string, args: {
  product_id: number;
  type: MovementType;
  qty: number;
  note?: string | null;
}): Product {
  const db = getShopDb(shop);
  const product = getProduct(shop, args.product_id);
  if (!product) throw new PosError("ບໍ່ພົບສິນຄ້ານີ້");
  if (!Number.isFinite(args.qty)) throw new PosError("ຈຳນວນບໍ່ຖືກຕ້ອງ");

  let signed: number;
  if (args.type === "adjust") {
    signed = args.qty - product.stock; // qty is the counted total
  } else if (args.type === "out") {
    if (args.qty <= 0) throw new PosError("ຈຳນວນຕ້ອງຫຼາຍກວ່າ 0");
    if (args.qty > product.stock)
      throw new PosError(`ສະຕັອກບໍ່ພຽງພໍ: ເຫຼືອ ${product.stock} ${product.unit}`);
    signed = -args.qty;
  } else {
    if (args.qty <= 0) throw new PosError("ຈຳນວນຕ້ອງຫຼາຍກວ່າ 0");
    signed = args.qty;
  }

  db.prepare(
    `INSERT INTO stock_movements (product_id, type, qty, note) VALUES (?, ?, ?, ?)`,
  ).run(args.product_id, args.type, signed, args.note?.trim() || null);

  return getProduct(shop, args.product_id)!;
}

export function lowStockProducts(shop: string): Product[] {
  return getShopDb(shop)
    .prepare(
      `${PRODUCT_SELECT} WHERE p.active = 1 AND p.reorder_level > 0 AND COALESCE(m.total,0) <= p.reorder_level
       ORDER BY (COALESCE(m.total,0) - p.reorder_level), p.name COLLATE NOCASE`,
    )
    .all() as Product[];
}

/* --------------------------------- sales -------------------------------- */

export class PosError extends Error {}

export type CheckoutInput = {
  items: Array<{ product_id: number; qty: number; price?: number }>;
  discount?: number;
  paid?: number;
  payment_method?: string;
  /** Filled in from the session by the route handler, never by the client. */
  user_id?: number;
  cashier?: string;
};

export function createSale(shop: string, input: CheckoutInput): SaleWithItems {
  const db = getShopDb(shop);
  if (!input.items?.length) throw new PosError("ຕະກ້າວ່າງເປົ່າ");

  const run = db.transaction((): number => {
    // Resolve every line against live product + stock data first.
    const lines = input.items.map((line) => {
      const p = getProduct(shop, line.product_id);
      if (!p) throw new PosError("ບໍ່ພົບສິນຄ້າໃນຕະກ້າ");
      if (!(line.qty > 0)) throw new PosError(`ຈຳນວນຂອງ "${p.name}" ບໍ່ຖືກຕ້ອງ`);
      if (line.qty > p.stock)
        throw new PosError(`"${p.name}" ສະຕັອກບໍ່ພຽງພໍ: ເຫຼືອ ${p.stock} ${p.unit}`);
      const price = line.price ?? p.price;
      return { p, qty: line.qty, price, line_total: round(price * line.qty) };
    });

    const subtotal = round(lines.reduce((s, l) => s + l.line_total, 0));
    const discount = clamp(round(input.discount ?? 0), 0, subtotal);
    const total = round(subtotal - discount);
    const paid = round(input.paid ?? total);
    if (paid < total) throw new PosError("ຮັບເງິນໜ້ອຍກວ່າຍອດທີ່ຕ້ອງຈ່າຍ");

    const saleId = db
      .prepare(
        `INSERT INTO sales (code, subtotal, discount, total, paid, change_due, payment_method, user_id, cashier)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        nextSaleCode(shop),
        subtotal,
        discount,
        total,
        paid,
        round(paid - total),
        input.payment_method ?? "cash",
        input.user_id ?? null,
        input.cashier ?? null,
      ).lastInsertRowid as number;

    const insertItem = db.prepare(
      `INSERT INTO sale_items (sale_id, product_id, sku, name, price, cost_price, qty, line_total)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const insertMovement = db.prepare(
      `INSERT INTO stock_movements (product_id, type, qty, note, sale_id)
       VALUES (?, 'sale', ?, NULL, ?)`,
    );

    for (const l of lines) {
      insertItem.run(
        saleId,
        l.p.id,
        l.p.sku,
        l.p.name,
        l.price,
        l.p.cost_price,
        l.qty,
        l.line_total,
      );
      insertMovement.run(l.p.id, -l.qty, saleId);
    }
    return saleId;
  });

  return getSale(shop, run())!;
}

function nextSaleCode(shop: string): string {
  const db = getShopDb(shop);
  const { d } = db.prepare("SELECT strftime('%Y%m%d', 'now', 'localtime') AS d").get() as {
    d: string;
  };
  const { n } = db
    .prepare("SELECT COUNT(*) AS n FROM sales WHERE date(created_at) = date('now','localtime')")
    .get() as { n: number };
  return `B${d}-${String(n + 1).padStart(4, "0")}`;
}

export function getSale(shop: string, id: number): SaleWithItems | undefined {
  const db = getShopDb(shop);
  const sale = db.prepare("SELECT * FROM sales WHERE id = ?").get(id) as Sale | undefined;
  if (!sale) return undefined;
  const items = db
    .prepare("SELECT * FROM sale_items WHERE sale_id = ? ORDER BY id")
    .all(id) as SaleItem[];
  return { ...sale, items };
}

export function listSales(shop: string, opts: { from?: string; to?: string; limit?: number } = {}): Sale[] {
  const where: string[] = [];
  const params: unknown[] = [];
  if (opts.from) {
    where.push("date(s.created_at) >= date(?)");
    params.push(opts.from);
  }
  if (opts.to) {
    where.push("date(s.created_at) <= date(?)");
    params.push(opts.to);
  }
  params.push(opts.limit ?? 200);

  return getShopDb(shop)
    .prepare(
      `SELECT s.*, (SELECT COALESCE(SUM(qty),0) FROM sale_items i WHERE i.sale_id = s.id) AS item_count
       FROM sales s
       ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
       ORDER BY s.id DESC
       LIMIT ?`,
    )
    .all(...params) as Sale[];
}

/* -------------------------------- reports ------------------------------- */

export function dailyReport(shop: string, opts: { from?: string; to?: string } = {}): DailyReportRow[] {
  const where: string[] = [];
  const range: unknown[] = [];
  if (opts.from) {
    where.push("date(s.created_at) >= date(?)");
    range.push(opts.from);
  }
  if (opts.to) {
    where.push("date(s.created_at) <= date(?)");
    range.push(opts.to);
  }
  const filter = where.length ? `WHERE ${where.join(" AND ")}` : "";

  // Revenue comes from sales.total (discount already applied); quantity and
  // cost come from the line items. Kept as two aggregates so the sale-level
  // discount is never multiplied by the number of lines.
  const rows = getShopDb(shop)
    .prepare(
      `SELECT h.day, h.sales_count, h.revenue,
              COALESCE(l.items_sold, 0) AS items_sold,
              COALESCE(l.cost, 0)       AS cost
       FROM (
         SELECT date(s.created_at) AS day, COUNT(*) AS sales_count, COALESCE(SUM(s.total),0) AS revenue
         FROM sales s ${filter} GROUP BY day
       ) h
       LEFT JOIN (
         SELECT date(s.created_at) AS day,
                COALESCE(SUM(i.qty),0) AS items_sold,
                COALESCE(SUM(i.cost_price * i.qty),0) AS cost
         FROM sale_items i JOIN sales s ON s.id = i.sale_id ${filter} GROUP BY day
       ) l ON l.day = h.day
       ORDER BY h.day DESC`,
    )
    .all(...range, ...range) as Array<Omit<DailyReportRow, "profit">>;

  return rows.map((row) => ({ ...row, profit: round(row.revenue - row.cost) }));
}

export function topProducts(shop: string, limit = 10, opts: { from?: string; to?: string } = {}) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (opts.from) {
    where.push("date(s.created_at) >= date(?)");
    params.push(opts.from);
  }
  if (opts.to) {
    where.push("date(s.created_at) <= date(?)");
    params.push(opts.to);
  }
  params.push(limit);

  return getShopDb(shop)
    .prepare(
      `SELECT i.name, i.sku, SUM(i.qty) AS qty, SUM(i.line_total) AS revenue
       FROM sale_items i JOIN sales s ON s.id = i.sale_id
       ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
       GROUP BY i.sku, i.name
       ORDER BY revenue DESC
       LIMIT ?`,
    )
    .all(...params) as Array<{ name: string; sku: string; qty: number; revenue: number }>;
}

export function dashboardSummary(shop: string) {
  const db = getShopDb(shop);
  const today = db
    .prepare(
      `SELECT COUNT(*) AS sales_count, COALESCE(SUM(total),0) AS revenue
       FROM sales WHERE date(created_at) = date('now','localtime')`,
    )
    .get() as { sales_count: number; revenue: number };
  const { products } = db
    .prepare("SELECT COUNT(*) AS products FROM products WHERE active = 1")
    .get() as { products: number };
  return { ...today, products, lowStock: lowStockProducts(shop).length };
}

/* -------------------------------- helpers ------------------------------- */

function round(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
function clamp(n: number, min: number, max: number): number {
  return Math.min(Math.max(n, min), max);
}
