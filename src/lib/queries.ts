import { prisma, round2, toNumber } from "./prisma";
import { deleteUpload } from "./uploads";
import { SHOP_TIMEZONE, localDateISO, localDateRange, todayRange } from "./time";
import type {
  DailyReportRow,
  MovementType,
  Product,
  Sale,
  SaleItem,
  SaleWithItems,
  StockMovement,
} from "./types";

/**
 * Every function here takes `shopId` first and filters on it.
 *
 * Shops used to be separate database files, which made isolation physical. In
 * one shared PostgreSQL it is only as good as these WHERE clauses, so the
 * parameter is required rather than optional and is never derived from
 * anything the client sent.
 */

export class PosError extends Error {}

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

type ProductRow = {
  id: number;
  sku: string;
  name: string;
  category: string | null;
  unit: string;
  costPrice: unknown;
  price: unknown;
  reorderLevel: unknown;
  description: string | null;
  image: string | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
};

/** Stock is derived from the movement ledger, never stored on the product. */
async function stockByProduct(shopId: number): Promise<Map<number, number>> {
  const rows = await prisma.stockMovement.groupBy({
    by: ["productId"],
    where: { shopId },
    _sum: { qty: true },
  });
  return new Map(rows.map((r) => [r.productId, toNumber(r._sum.qty)]));
}

function shapeProduct(row: ProductRow, stock: number): Product {
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    category: row.category,
    unit: row.unit,
    cost_price: toNumber(row.costPrice),
    price: toNumber(row.price),
    reorder_level: toNumber(row.reorderLevel),
    description: row.description,
    image: row.image,
    active: row.active ? 1 : 0,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
    stock,
  };
}

/* ------------------------------- products ------------------------------- */

export async function listProducts(
  shopId: number,
  opts: { q?: string; onlyActive?: boolean } = {},
): Promise<Product[]> {
  const q = opts.q?.trim();
  const rows = await prisma.product.findMany({
    where: {
      shopId,
      ...(opts.onlyActive ? { active: true } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" as const } },
              { sku: { contains: q, mode: "insensitive" as const } },
              { category: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    },
    orderBy: { name: "asc" },
  });

  const stock = await stockByProduct(shopId);
  return rows.map((r) => shapeProduct(r, stock.get(r.id) ?? 0));
}

export async function getProduct(shopId: number, id: number): Promise<Product | undefined> {
  const row = await prisma.product.findFirst({ where: { id, shopId } });
  if (!row) return undefined;

  const sum = await prisma.stockMovement.aggregate({
    where: { shopId, productId: id },
    _sum: { qty: true },
  });
  return shapeProduct(row, toNumber(sum._sum.qty));
}

/** Barcode / SKU lookup for the scanner field. */
export async function findProductByCode(
  shopId: number,
  code: string,
): Promise<Product | undefined> {
  const row = await prisma.product.findFirst({
    where: { shopId, sku: code.trim(), active: true },
  });
  return row ? getProduct(shopId, row.id) : undefined;
}

export async function createProduct(shopId: number, input: ProductInput): Promise<Product> {
  const row = await prisma.product.create({
    data: {
      shopId,
      sku: input.sku.trim(),
      name: input.name.trim(),
      category: input.category?.trim() || null,
      unit: input.unit?.trim() || "ອັນ",
      costPrice: input.cost_price ?? 0,
      price: input.price ?? 0,
      reorderLevel: input.reorder_level ?? 0,
      description: input.description?.trim() || null,
      image: input.image?.trim() || null,
      active: input.active !== false,
    },
  });
  return shapeProduct(row, 0);
}

export async function updateProduct(
  shopId: number,
  id: number,
  input: Partial<ProductInput>,
): Promise<Product | undefined> {
  const current = await prisma.product.findFirst({ where: { id, shopId } });
  if (!current) return undefined;

  const image = input.image !== undefined ? input.image?.trim() || null : current.image;

  await prisma.product.update({
    where: { id },
    data: {
      sku: (input.sku ?? current.sku).trim(),
      name: (input.name ?? current.name).trim(),
      category: input.category !== undefined ? input.category?.trim() || null : current.category,
      unit: (input.unit ?? current.unit).trim() || "ອັນ",
      costPrice: input.cost_price ?? current.costPrice,
      price: input.price ?? current.price,
      reorderLevel: input.reorder_level ?? current.reorderLevel,
      description:
        input.description !== undefined ? input.description?.trim() || null : current.description,
      image,
      active: input.active === undefined ? current.active : input.active,
    },
  });

  // The old photo is unreachable once the row no longer points at it.
  if (current.image && current.image !== image) await deleteUpload(shopId, current.image);

  return getProduct(shopId, id);
}

export async function deleteProduct(shopId: number, id: number): Promise<boolean> {
  const product = await prisma.product.findFirst({ where: { id, shopId } });
  if (!product) return false;

  const sold = await prisma.saleItem.count({ where: { shopId, productId: id } });

  // Keep history intact: products that have been sold are archived, not removed.
  if (sold > 0) {
    await prisma.product.update({ where: { id }, data: { active: false } });
    return true;
  }

  await prisma.product.delete({ where: { id } });
  await deleteUpload(shopId, product.image);
  return true;
}

export async function listCategories(shopId: number): Promise<string[]> {
  const rows = await prisma.product.findMany({
    where: { shopId, category: { not: null } },
    select: { category: true },
    distinct: ["category"],
    orderBy: { category: "asc" },
  });
  return rows.map((r) => r.category!).filter((c) => c.trim() !== "");
}

/* --------------------------------- stock -------------------------------- */

export async function listMovements(shopId: number, limit = 100): Promise<StockMovement[]> {
  const rows = await prisma.stockMovement.findMany({
    where: { shopId },
    orderBy: { id: "desc" },
    take: limit,
    include: { product: { select: { sku: true, name: true, unit: true } } },
  });

  return rows.map((m) => ({
    id: m.id,
    product_id: m.productId,
    type: m.type as MovementType,
    qty: toNumber(m.qty),
    note: m.note,
    sale_id: m.saleId,
    created_at: m.createdAt.toISOString(),
    sku: m.product.sku,
    name: m.product.name,
    unit: m.product.unit,
  }));
}

/**
 * Record a stock movement.
 * `in`/`return` add, `out` removes, `adjust` sets the level to an absolute count.
 */
export async function recordMovement(
  shopId: number,
  args: { product_id: number; type: MovementType; qty: number; note?: string | null },
): Promise<Product> {
  const product = await getProduct(shopId, args.product_id);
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

  await prisma.stockMovement.create({
    data: {
      shopId,
      productId: args.product_id,
      type: args.type,
      qty: signed,
      note: args.note?.trim() || null,
    },
  });

  return (await getProduct(shopId, args.product_id))!;
}

export async function lowStockProducts(shopId: number): Promise<Product[]> {
  const products = await listProducts(shopId, { onlyActive: true });
  return products
    .filter((p) => p.reorder_level > 0 && p.stock <= p.reorder_level)
    .sort((a, b) => a.stock - a.reorder_level - (b.stock - b.reorder_level));
}

/* --------------------------------- sales -------------------------------- */

export type CheckoutInput = {
  items: Array<{ product_id: number; qty: number; price?: number }>;
  discount?: number;
  paid?: number;
  payment_method?: string;
  /** Filled in from the session by the route handler, never by the client. */
  user_id?: number;
  cashier?: string;
};

export async function createSale(shopId: number, input: CheckoutInput): Promise<SaleWithItems> {
  if (!input.items?.length) throw new PosError("ຕະກ້າວ່າງເປົ່າ");

  const saleId = await prisma.$transaction(async (tx) => {
    // Re-read live stock inside the transaction so two tills can't both sell
    // the last unit.
    const ids = input.items.map((i) => i.product_id);
    const products = await tx.product.findMany({ where: { shopId, id: { in: ids } } });
    const stockRows = await tx.stockMovement.groupBy({
      by: ["productId"],
      where: { shopId, productId: { in: ids } },
      _sum: { qty: true },
    });
    const stock = new Map(stockRows.map((r) => [r.productId, toNumber(r._sum.qty)]));
    const byId = new Map(products.map((p) => [p.id, p]));

    const lines = input.items.map((line) => {
      const p = byId.get(line.product_id);
      if (!p) throw new PosError("ບໍ່ພົບສິນຄ້າໃນຕະກ້າ");
      const onHand = stock.get(p.id) ?? 0;
      if (!(line.qty > 0)) throw new PosError(`ຈຳນວນຂອງ "${p.name}" ບໍ່ຖືກຕ້ອງ`);
      if (line.qty > onHand)
        throw new PosError(`"${p.name}" ສະຕັອກບໍ່ພຽງພໍ: ເຫຼືອ ${onHand} ${p.unit}`);

      const price = line.price ?? toNumber(p.price);
      return { p, qty: line.qty, price, lineTotal: round2(price * line.qty) };
    });

    const subtotal = round2(lines.reduce((s, l) => s + l.lineTotal, 0));
    const discount = Math.min(Math.max(round2(input.discount ?? 0), 0), subtotal);
    const total = round2(subtotal - discount);
    const paid = round2(input.paid ?? total);
    if (paid < total) throw new PosError("ຮັບເງິນໜ້ອຍກວ່າຍອດທີ່ຕ້ອງຈ່າຍ");

    const sale = await tx.sale.create({
      data: {
        shopId,
        code: await nextSaleCode(tx, shopId),
        subtotal,
        discount,
        total,
        paid,
        changeDue: round2(paid - total),
        paymentMethod: input.payment_method ?? "cash",
        userId: input.user_id ?? null,
        cashier: input.cashier ?? null,
        items: {
          create: lines.map((l) => ({
            shopId,
            productId: l.p.id,
            sku: l.p.sku,
            name: l.p.name,
            price: l.price,
            costPrice: l.p.costPrice,
            qty: l.qty,
            lineTotal: l.lineTotal,
          })),
        },
        movements: {
          create: lines.map((l) => ({
            shopId,
            productId: l.p.id,
            type: "sale",
            qty: -l.qty,
          })),
        },
      },
    });

    return sale.id;
  });

  return (await getSale(shopId, saleId))!;
}

type TxClient = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/** B20260817-0001, numbered per shop per local day. */
async function nextSaleCode(tx: TxClient, shopId: number): Promise<string> {
  const { gte, lt } = todayRange();
  const used = await tx.sale.count({ where: { shopId, createdAt: { gte, lt } } });
  return `B${localDateISO().replace(/-/g, "")}-${String(used + 1).padStart(4, "0")}`;
}

function shapeSale(row: {
  id: number;
  code: string;
  subtotal: unknown;
  discount: unknown;
  total: unknown;
  paid: unknown;
  changeDue: unknown;
  paymentMethod: string;
  userId: number | null;
  cashier: string | null;
  createdAt: Date;
}): Sale {
  return {
    id: row.id,
    code: row.code,
    subtotal: toNumber(row.subtotal),
    discount: toNumber(row.discount),
    total: toNumber(row.total),
    paid: toNumber(row.paid),
    change_due: toNumber(row.changeDue),
    payment_method: row.paymentMethod,
    user_id: row.userId,
    cashier: row.cashier,
    created_at: row.createdAt.toISOString(),
  };
}

export async function getSale(shopId: number, id: number): Promise<SaleWithItems | undefined> {
  const row = await prisma.sale.findFirst({
    where: { id, shopId },
    include: { items: { orderBy: { id: "asc" } } },
  });
  if (!row) return undefined;

  const items: SaleItem[] = row.items.map((i) => ({
    id: i.id,
    sale_id: i.saleId,
    product_id: i.productId,
    sku: i.sku,
    name: i.name,
    price: toNumber(i.price),
    cost_price: toNumber(i.costPrice),
    qty: toNumber(i.qty),
    line_total: toNumber(i.lineTotal),
  }));

  return { ...shapeSale(row), items };
}

export async function listSales(
  shopId: number,
  opts: { from?: string; to?: string; limit?: number } = {},
): Promise<Sale[]> {
  const range = localDateRange(opts.from, opts.to);
  const rows = await prisma.sale.findMany({
    where: { shopId, ...(range.gte || range.lt ? { createdAt: range } : {}) },
    orderBy: { id: "desc" },
    take: opts.limit ?? 200,
    include: { _count: { select: { items: true } }, items: { select: { qty: true } } },
  });

  return rows.map((r) => ({
    ...shapeSale(r),
    item_count: r.items.reduce((s, i) => s + toNumber(i.qty), 0),
  }));
}

/* -------------------------------- reports ------------------------------- */

/**
 * Daily figures grouped by the shop's local calendar day. Done in SQL with an
 * explicit timezone because grouping in UTC would push evening sales onto the
 * wrong day.
 */
export async function dailyReport(
  shopId: number,
  opts: { from?: string; to?: string } = {},
): Promise<DailyReportRow[]> {
  const range = localDateRange(opts.from, opts.to);
  const from = range.gte ?? new Date(0);
  const to = range.lt ?? new Date(8.64e15);

  // Revenue comes from sales.total (discount already applied); quantity and
  // cost come from the line items. Two separate aggregates, joined by day, so
  // a sale-level discount is never multiplied by the number of lines.
  const rows = await prisma.$queryRaw<
    Array<{ day: string; sales_count: bigint; items_sold: string; revenue: string; cost: string }>
  >`
    SELECT h.day,
           h.sales_count,
           h.revenue,
           COALESCE(l.items_sold, 0) AS items_sold,
           COALESCE(l.cost, 0)       AS cost
      FROM (
        SELECT to_char(created_at AT TIME ZONE ${SHOP_TIMEZONE}, 'YYYY-MM-DD') AS day,
               COUNT(*)              AS sales_count,
               COALESCE(SUM(total),0) AS revenue
          FROM sales
         WHERE shop_id = ${shopId} AND created_at >= ${from} AND created_at < ${to}
         GROUP BY 1
      ) h
      LEFT JOIN (
        SELECT to_char(s.created_at AT TIME ZONE ${SHOP_TIMEZONE}, 'YYYY-MM-DD') AS day,
               COALESCE(SUM(i.qty),0)                  AS items_sold,
               COALESCE(SUM(i.cost_price * i.qty),0)   AS cost
          FROM sale_items i JOIN sales s ON s.id = i.sale_id
         WHERE s.shop_id = ${shopId} AND s.created_at >= ${from} AND s.created_at < ${to}
         GROUP BY 1
      ) l ON l.day = h.day
     ORDER BY h.day DESC`;

  return rows.map((r) => {
    const revenue = Number(r.revenue);
    const cost = Number(r.cost);
    return {
      day: r.day,
      sales_count: Number(r.sales_count),
      items_sold: Number(r.items_sold),
      revenue,
      cost,
      profit: round2(revenue - cost),
    };
  });
}

export async function topProducts(
  shopId: number,
  limit = 10,
  opts: { from?: string; to?: string } = {},
) {
  const range = localDateRange(opts.from, opts.to);
  const rows = await prisma.saleItem.groupBy({
    by: ["sku", "name"],
    where: {
      shopId,
      ...(range.gte || range.lt ? { sale: { createdAt: range } } : {}),
    },
    _sum: { qty: true, lineTotal: true },
    orderBy: { _sum: { lineTotal: "desc" } },
    take: limit,
  });

  return rows.map((r) => ({
    name: r.name,
    sku: r.sku,
    qty: toNumber(r._sum.qty),
    revenue: toNumber(r._sum.lineTotal),
  }));
}

export async function dashboardSummary(shopId: number) {
  const { gte, lt } = todayRange();
  const [today, products, low] = await Promise.all([
    prisma.sale.aggregate({
      where: { shopId, createdAt: { gte, lt } },
      _count: { id: true },
      _sum: { total: true },
    }),
    prisma.product.count({ where: { shopId, active: true } }),
    lowStockProducts(shopId),
  ]);

  return {
    sales_count: today._count.id,
    revenue: toNumber(today._sum.total),
    products,
    lowStock: low.length,
  };
}
