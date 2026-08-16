import { prisma, toNumber } from "./prisma";
import { hashPassword } from "./password";
import { DEFAULT_CURRENCY, isCurrencyCode } from "./currency";
import { SHOP_CODE_RE } from "./paths";
import { seedDemoProducts } from "./seed";

export type ShopStatus = "active" | "expiring" | "expired" | "disabled";

export type Shop = {
  id: number;
  code: string;
  name: string;
  address: string | null;
  phone: string | null;
  tax_id: string | null;
  note: string | null;
  currency: string;
  active: number;
  starts_at: string;
  expires_at: string;
  created_at: string;
  updated_at: string;
};

export type ShopWithStatus = Shop & {
  status: ShopStatus;
  /** Negative once the shop is past its expiry date. */
  daysLeft: number;
  /** True when the shop must be blocked from normal use. */
  blocked: boolean;
};

export type ShopStats = { users: number; products: number; sales: number; revenue: number };

export class ShopError extends Error {}

/** Warn in the UI once a shop is this close to running out. */
const EXPIRING_SOON_DAYS = 7;

/** Dates are stored as DATE (no time), so compare on the UTC calendar day. */
export function daysUntil(date: Date): number {
  const target = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / 86_400_000);
}

type ShopRow = {
  id: number;
  code: string;
  name: string;
  address: string | null;
  phone: string | null;
  taxId: string | null;
  note: string | null;
  currency: string;
  active: boolean;
  startsAt: Date;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
};

export function withStatus(row: ShopRow): ShopWithStatus {
  const daysLeft = daysUntil(row.expiresAt);
  const status: ShopStatus = !row.active
    ? "disabled"
    : daysLeft < 0
      ? "expired"
      : daysLeft <= EXPIRING_SOON_DAYS
        ? "expiring"
        : "active";

  return {
    id: row.id,
    code: row.code,
    name: row.name,
    address: row.address,
    phone: row.phone,
    tax_id: row.taxId,
    note: row.note,
    currency: row.currency,
    active: row.active ? 1 : 0,
    starts_at: row.startsAt.toISOString().slice(0, 10),
    expires_at: row.expiresAt.toISOString().slice(0, 10),
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
    status,
    daysLeft,
    blocked: status === "disabled" || status === "expired",
  };
}

/* --------------------------------- reads --------------------------------- */

export async function listShops(): Promise<ShopWithStatus[]> {
  const rows = await prisma.shop.findMany({ orderBy: { name: "asc" } });
  return rows.map(withStatus);
}

export async function getShop(id: number): Promise<ShopWithStatus | undefined> {
  const row = await prisma.shop.findUnique({ where: { id } });
  return row ? withStatus(row) : undefined;
}

export async function getShopByCode(code: string): Promise<ShopWithStatus | undefined> {
  const row = await prisma.shop.findFirst({
    where: { code: { equals: code, mode: "insensitive" } },
  });
  return row ? withStatus(row) : undefined;
}

/** Counters for the management table, in a few grouped queries rather than N. */
export async function allShopStats(): Promise<Map<number, ShopStats>> {
  const [users, products, sales] = await Promise.all([
    prisma.user.groupBy({ by: ["shopId"], _count: { id: true } }),
    prisma.product.groupBy({ by: ["shopId"], where: { active: true }, _count: { id: true } }),
    prisma.sale.groupBy({ by: ["shopId"], _count: { id: true }, _sum: { total: true } }),
  ]);

  const stats = new Map<number, ShopStats>();
  const ensure = (id: number) => {
    if (!stats.has(id)) stats.set(id, { users: 0, products: 0, sales: 0, revenue: 0 });
    return stats.get(id)!;
  };

  for (const r of users) if (r.shopId !== null) ensure(r.shopId).users = r._count.id;
  for (const r of products) ensure(r.shopId).products = r._count.id;
  for (const r of sales) {
    const s = ensure(r.shopId);
    s.sales = r._count.id;
    s.revenue = toNumber(r._sum.total);
  }
  return stats;
}

/* -------------------------------- writes --------------------------------- */

export type CreateShopInput = {
  code: string;
  name: string;
  address?: string | null;
  phone?: string | null;
  tax_id?: string | null;
  note?: string | null;
  currency?: string;
  /** How long the shop may use the system, in days. */
  durationDays: number;
  seedDemo?: boolean;
  admin: { username: string; password: string; name: string };
};

export async function createShop(input: CreateShopInput): Promise<ShopWithStatus> {
  const code = input.code.trim().toUpperCase();

  if (!SHOP_CODE_RE.test(code)) {
    throw new ShopError("ລະຫັດຮ້ານຕ້ອງເປັນ A-Z, 0-9 ຫຼື - ຄວາມຍາວ 2-20 ຕົວ");
  }
  if (await getShopByCode(code)) throw new ShopError("ລະຫັດຮ້ານນີ້ຖືກໃຊ້ແລ້ວ");
  if (!input.name.trim()) throw new ShopError("ກະລຸນາປ້ອນຊື່ຮ້ານ");
  if (!(input.durationDays > 0)) throw new ShopError("ໄລຍະເວລາຕ້ອງຫຼາຍກວ່າ 0 ມື້");
  if (!input.admin.username.trim()) throw new ShopError("ກະລຸນາປ້ອນຊື່ຜູ້ໃຊ້ຂອງຜູ້ດູແລຮ້ານ");

  const taken = await prisma.user.findFirst({
    where: { username: { equals: input.admin.username.trim(), mode: "insensitive" } },
  });
  if (taken) throw new ShopError("ຊື່ຜູ້ໃຊ້ນີ້ຖືກໃຊ້ແລ້ວ");

  const expiresAt = new Date();
  expiresAt.setUTCDate(expiresAt.getUTCDate() + Math.floor(input.durationDays));

  // A shop nobody can log into is useless, so the first admin is created with it.
  const shop = await prisma.shop.create({
    data: {
      code,
      name: input.name.trim(),
      address: input.address?.trim() || null,
      phone: input.phone?.trim() || null,
      taxId: input.tax_id?.trim() || null,
      note: input.note?.trim() || null,
      currency: isCurrencyCode(input.currency) ? input.currency : DEFAULT_CURRENCY,
      expiresAt: new Date(
        Date.UTC(expiresAt.getUTCFullYear(), expiresAt.getUTCMonth(), expiresAt.getUTCDate()),
      ),
      users: {
        create: {
          username: input.admin.username.trim(),
          passwordHash: hashPassword(input.admin.password),
          name: input.admin.name.trim() || "ຜູ້ດູແລຮ້ານ",
          role: "admin",
        },
      },
    },
  });

  if (input.seedDemo !== false) await seedDemoProducts(shop.id);

  return withStatus(shop);
}

export type UpdateShopInput = {
  name?: string;
  address?: string | null;
  phone?: string | null;
  tax_id?: string | null;
  note?: string | null;
  currency?: string;
  active?: boolean;
  /** Absolute new expiry date (YYYY-MM-DD). */
  expires_at?: string;
  /** Or push the current expiry out by this many days. */
  extendDays?: number;
};

export async function updateShop(
  id: number,
  input: UpdateShopInput,
): Promise<ShopWithStatus | undefined> {
  const current = await prisma.shop.findUnique({ where: { id } });
  if (!current) return undefined;

  let expiresAt = current.expiresAt;
  if (input.expires_at) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.expires_at)) throw new ShopError("ຮູບແບບວັນທີບໍ່ຖືກຕ້ອງ");
    const [y, m, d] = input.expires_at.split("-").map(Number);
    expiresAt = new Date(Date.UTC(y, m - 1, d));
  }
  if (input.extendDays) {
    // Extending an already-expired shop counts from today, not from a date in
    // the past — otherwise "+30 days" could still leave it expired.
    const now = new Date();
    const today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    const base = daysUntil(expiresAt) < 0 ? today : expiresAt;
    expiresAt = new Date(base.getTime() + Math.floor(input.extendDays) * 86_400_000);
  }

  const row = await prisma.shop.update({
    where: { id },
    data: {
      name: (input.name ?? current.name).trim(),
      address: input.address !== undefined ? input.address?.trim() || null : current.address,
      phone: input.phone !== undefined ? input.phone?.trim() || null : current.phone,
      taxId: input.tax_id !== undefined ? input.tax_id?.trim() || null : current.taxId,
      note: input.note !== undefined ? input.note?.trim() || null : current.note,
      currency: isCurrencyCode(input.currency) ? input.currency : current.currency,
      active: input.active === undefined ? current.active : input.active,
      expiresAt,
    },
  });

  return withStatus(row);
}

/** Removes the shop, its users, products, sales and images. Irreversible. */
export async function deleteShop(id: number): Promise<boolean> {
  const shop = await prisma.shop.findUnique({ where: { id } });
  if (!shop) return false;

  // Everything hangs off Shop and cascades.
  await prisma.shop.delete({ where: { id } });
  return true;
}
