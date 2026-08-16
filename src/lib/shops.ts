import fs from "node:fs";
import { getSystemDb } from "./systemDb";
import { closeShopDb, getShopDb, seedDemoProducts } from "./db";
import { SHOP_CODE_RE, shopDir } from "./paths";
import { hashPassword } from "./password";
import { DEFAULT_CURRENCY, isCurrencyCode } from "./currency";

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

export type ShopStats = {
  users: number;
  products: number;
  sales: number;
  revenue: number;
};

export class ShopError extends Error {}

/** Warn in the UI once a shop is this close to running out. */
const EXPIRING_SOON_DAYS = 7;

export function daysUntil(dateISO: string): number {
  const [y, m, d] = dateISO.slice(0, 10).split("-").map(Number);
  const target = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

export function withStatus(shop: Shop): ShopWithStatus {
  const daysLeft = daysUntil(shop.expires_at);
  const status: ShopStatus =
    shop.active !== 1
      ? "disabled"
      : daysLeft < 0
        ? "expired"
        : daysLeft <= EXPIRING_SOON_DAYS
          ? "expiring"
          : "active";

  return { ...shop, status, daysLeft, blocked: status === "disabled" || status === "expired" };
}

/* --------------------------------- reads --------------------------------- */

export function listShops(): ShopWithStatus[] {
  const rows = getSystemDb()
    .prepare("SELECT * FROM shops ORDER BY name COLLATE NOCASE")
    .all() as Shop[];
  return rows.map(withStatus);
}

export function getShop(id: number): ShopWithStatus | undefined {
  const row = getSystemDb().prepare("SELECT * FROM shops WHERE id = ?").get(id) as
    | Shop
    | undefined;
  return row ? withStatus(row) : undefined;
}

export function getShopByCode(code: string): ShopWithStatus | undefined {
  const row = getSystemDb()
    .prepare("SELECT * FROM shops WHERE code = ? COLLATE NOCASE")
    .get(code) as Shop | undefined;
  return row ? withStatus(row) : undefined;
}

/** Per-shop counters for the management table. Opens each shop's own database. */
export function shopStats(shop: Shop): ShopStats {
  const { users } = getSystemDb()
    .prepare("SELECT COUNT(*) AS users FROM users WHERE shop_id = ?")
    .get(shop.id) as { users: number };

  try {
    const db = getShopDb(shop.code);
    const { products } = db
      .prepare("SELECT COUNT(*) AS products FROM products WHERE active = 1")
      .get() as { products: number };
    const { sales, revenue } = db
      .prepare("SELECT COUNT(*) AS sales, COALESCE(SUM(total),0) AS revenue FROM sales")
      .get() as { sales: number; revenue: number };
    return { users, products, sales, revenue };
  } catch {
    // A shop folder that can't be opened shouldn't break the whole list.
    return { users, products: 0, sales: 0, revenue: 0 };
  }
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

export function createShop(input: CreateShopInput): ShopWithStatus {
  const sys = getSystemDb();
  const code = input.code.trim().toUpperCase();

  if (!SHOP_CODE_RE.test(code)) {
    throw new ShopError("ລະຫັດຮ້ານຕ້ອງເປັນ A-Z, 0-9 ຫຼື - ຄວາມຍາວ 2-20 ຕົວ");
  }
  if (getShopByCode(code)) throw new ShopError("ລະຫັດຮ້ານນີ້ຖືກໃຊ້ແລ້ວ");
  if (!input.name.trim()) throw new ShopError("ກະລຸນາປ້ອນຊື່ຮ້ານ");
  if (!(input.durationDays > 0)) throw new ShopError("ໄລຍະເວລາຕ້ອງຫຼາຍກວ່າ 0 ມື້");
  if (!input.admin.username.trim()) throw new ShopError("ກະລຸນາປ້ອນຊື່ຜູ້ໃຊ້ຂອງຜູ້ດູແລຮ້ານ");

  const usernameTaken = sys
    .prepare("SELECT 1 FROM users WHERE username = ? COLLATE NOCASE")
    .get(input.admin.username.trim());
  if (usernameTaken) throw new ShopError("ຊື່ຜູ້ໃຊ້ນີ້ຖືກໃຊ້ແລ້ວ");

  // Register the shop and its first admin together — a shop nobody can log
  // into is useless, so neither half should exist without the other.
  const shopId = sys.transaction(() => {
    const id = sys
      .prepare(
        `INSERT INTO shops (code, name, address, phone, tax_id, note, currency, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, date('now','localtime', ?))`,
      )
      .run(
        code,
        input.name.trim(),
        input.address?.trim() || null,
        input.phone?.trim() || null,
        input.tax_id?.trim() || null,
        input.note?.trim() || null,
        isCurrencyCode(input.currency) ? input.currency : DEFAULT_CURRENCY,
        `+${Math.floor(input.durationDays)} days`,
      ).lastInsertRowid as number;

    sys
      .prepare(
        "INSERT INTO users (username, password_hash, name, role, shop_id) VALUES (?, ?, ?, 'admin', ?)",
      )
      .run(
        input.admin.username.trim(),
        hashPassword(input.admin.password),
        input.admin.name.trim() || "ຜູ້ດູແລຮ້ານ",
        id,
      );

    return id;
  })();

  // Create the shop's own database outside the transaction — it's a separate file.
  const db = getShopDb(code);
  if (input.seedDemo !== false) seedDemoProducts(db);

  return getShop(shopId)!;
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

export function updateShop(id: number, input: UpdateShopInput): ShopWithStatus | undefined {
  const sys = getSystemDb();
  const current = getShop(id);
  if (!current) return undefined;

  let expires = current.expires_at;
  if (input.expires_at) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.expires_at)) throw new ShopError("ຮູບແບບວັນທີບໍ່ຖືກຕ້ອງ");
    expires = input.expires_at;
  }
  if (input.extendDays) {
    // Extending an already-expired shop counts from today, not from a date in
    // the past — otherwise "+30 days" could still leave it expired.
    const { today } = sys.prepare("SELECT date('now','localtime') AS today").get() as {
      today: string;
    };
    const base = current.daysLeft < 0 ? today : expires;
    const { next } = sys
      .prepare("SELECT date(?, ?) AS next")
      .get(base, `+${Math.floor(input.extendDays)} days`) as { next: string };
    expires = next;
  }

  sys
    .prepare(
      `UPDATE shops SET name = @name, address = @address, phone = @phone, tax_id = @tax_id,
         note = @note, currency = @currency, active = @active, expires_at = @expires_at,
         updated_at = datetime('now','localtime')
       WHERE id = @id`,
    )
    .run({
      id,
      name: (input.name ?? current.name).trim(),
      address: input.address !== undefined ? input.address?.trim() || null : current.address,
      phone: input.phone !== undefined ? input.phone?.trim() || null : current.phone,
      tax_id: input.tax_id !== undefined ? input.tax_id?.trim() || null : current.tax_id,
      note: input.note !== undefined ? input.note?.trim() || null : current.note,
      currency: isCurrencyCode(input.currency) ? input.currency : current.currency,
      active: input.active === undefined ? current.active : input.active ? 1 : 0,
      expires_at: expires,
    });

  return getShop(id);
}

/** Removes the shop, its users, its database and its photos. Irreversible. */
export function deleteShop(id: number): boolean {
  const shop = getShop(id);
  if (!shop) return false;

  closeShopDb(shop.code);
  getSystemDb().prepare("DELETE FROM shops WHERE id = ?").run(id);

  const dir = shopDir(shop.code);
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  return true;
}
