/**
 * One-time move from the old per-shop SQLite files into PostgreSQL.
 *
 *   npm run migrate:pg           refuses to run if Postgres already has shops
 *   npm run migrate:pg -- --force  wipes the Postgres rows first, then re-imports
 *
 * Reads data/system.db, data/shops/<CODE>/pos.db and each shop's uploads folder.
 * Nothing is deleted from disk — the SQLite files stay exactly as they are, so
 * this can be re-run and the old data is still there if anything looks wrong.
 */
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";

const DATA_DIR = path.join(process.cwd(), "data");
const SYSTEM_DB = path.join(DATA_DIR, "system.db");

/** SQLite held local-time strings; rebuild the instant in the same zone. */
function parseLocal(value: string | null): Date {
  if (!value) return new Date();
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}):(\d{2}))?/.exec(value);
  if (!m) return new Date(value);
  return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0));
}

/** DATE columns carry no time; use UTC midnight so the day can't shift. */
function parseDateOnly(value: string | null): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? "");
  if (!m) return new Date();
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
}

const contentTypes: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

type Row = Record<string, string | number | null>;

async function main() {
  const force = process.argv.includes("--force");

  if (!fs.existsSync(SYSTEM_DB)) {
    console.error(`No SQLite data found at ${SYSTEM_DB} — nothing to migrate.`);
    process.exit(2);
  }

  const existing = await prisma.shop.count();
  if (existing > 0 && !force) {
    console.error(
      `PostgreSQL already has ${existing} shop(s). Re-run with --force to wipe and re-import.`,
    );
    process.exit(2);
  }

  if (force && existing > 0) {
    console.log("[migrate] --force: clearing existing PostgreSQL rows");
    // Everything hangs off Shop, and the relations cascade.
    await prisma.shop.deleteMany({});
    await prisma.user.deleteMany({ where: { shopId: null } });
  }

  const sys = new Database(SYSTEM_DB, { readonly: true });
  const shops = sys.prepare("SELECT * FROM shops ORDER BY id").all() as Row[];
  const users = sys.prepare("SELECT * FROM users ORDER BY id").all() as Row[];

  const counts = {
    shops: 0, users: 0, products: 0, sales: 0, items: 0, movements: 0, qr: 0, images: 0,
  };

  /** old system-db shop id -> new Postgres shop id */
  const shopIdMap = new Map<number, number>();

  for (const s of shops) {
    const created = await prisma.shop.create({
      data: {
        code: String(s.code),
        name: String(s.name),
        address: (s.address as string) ?? null,
        phone: (s.phone as string) ?? null,
        taxId: (s.tax_id as string) ?? null,
        note: (s.note as string) ?? null,
        currency: String(s.currency ?? "LAK"),
        active: s.active === 1,
        startsAt: parseDateOnly(s.starts_at as string),
        expiresAt: parseDateOnly(s.expires_at as string),
        createdAt: parseLocal(s.created_at as string),
        updatedAt: parseLocal(s.updated_at as string),
      },
    });
    shopIdMap.set(Number(s.id), created.id);
    counts.shops++;
  }

  for (const u of users) {
    await prisma.user.create({
      data: {
        username: String(u.username),
        passwordHash: String(u.password_hash),
        name: String(u.name),
        role: String(u.role),
        shopId: u.shop_id === null ? null : (shopIdMap.get(Number(u.shop_id)) ?? null),
        active: u.active === 1,
        createdAt: parseLocal(u.created_at as string),
        updatedAt: parseLocal(u.updated_at as string),
      },
    });
    counts.users++;
  }
  sys.close();

  for (const s of shops) {
    const code = String(s.code);
    const shopId = shopIdMap.get(Number(s.id))!;
    const file = path.join(DATA_DIR, "shops", code, "pos.db");
    if (!fs.existsSync(file)) {
      console.warn(`[migrate] ${code}: no pos.db, skipping contents`);
      continue;
    }

    const db = new Database(file, { readonly: true });
    const productIdMap = new Map<number, number>();
    const saleIdMap = new Map<number, number>();

    for (const p of db.prepare("SELECT * FROM products ORDER BY id").all() as Row[]) {
      const created = await prisma.product.create({
        data: {
          shopId,
          sku: String(p.sku),
          name: String(p.name),
          category: (p.category as string) ?? null,
          unit: String(p.unit ?? "ອັນ"),
          costPrice: Number(p.cost_price ?? 0),
          price: Number(p.price ?? 0),
          reorderLevel: Number(p.reorder_level ?? 0),
          description: (p.description as string) ?? null,
          image: (p.image as string) ?? null,
          active: p.active === 1,
          createdAt: parseLocal(p.created_at as string),
          updatedAt: parseLocal(p.updated_at as string),
        },
      });
      productIdMap.set(Number(p.id), created.id);
      counts.products++;
    }

    // Sales before their items and movements, which both reference them.
    for (const sale of db.prepare("SELECT * FROM sales ORDER BY id").all() as Row[]) {
      const created = await prisma.sale.create({
        data: {
          shopId,
          code: String(sale.code),
          subtotal: Number(sale.subtotal ?? 0),
          discount: Number(sale.discount ?? 0),
          total: Number(sale.total ?? 0),
          paid: Number(sale.paid ?? 0),
          changeDue: Number(sale.change_due ?? 0),
          paymentMethod: String(sale.payment_method ?? "cash"),
          cashier: (sale.cashier as string) ?? null,
          createdAt: parseLocal(sale.created_at as string),
        },
      });
      saleIdMap.set(Number(sale.id), created.id);
      counts.sales++;
    }

    for (const item of db.prepare("SELECT * FROM sale_items ORDER BY id").all() as Row[]) {
      const saleId = saleIdMap.get(Number(item.sale_id));
      if (!saleId) continue;
      await prisma.saleItem.create({
        data: {
          shopId,
          saleId,
          productId:
            item.product_id === null ? null : (productIdMap.get(Number(item.product_id)) ?? null),
          sku: String(item.sku),
          name: String(item.name),
          price: Number(item.price ?? 0),
          costPrice: Number(item.cost_price ?? 0),
          qty: Number(item.qty ?? 0),
          lineTotal: Number(item.line_total ?? 0),
        },
      });
      counts.items++;
    }

    for (const m of db.prepare("SELECT * FROM stock_movements ORDER BY id").all() as Row[]) {
      const productId = productIdMap.get(Number(m.product_id));
      if (!productId) continue;
      await prisma.stockMovement.create({
        data: {
          shopId,
          productId,
          type: String(m.type),
          qty: Number(m.qty ?? 0),
          note: (m.note as string) ?? null,
          saleId: m.sale_id === null ? null : (saleIdMap.get(Number(m.sale_id)) ?? null),
          createdAt: parseLocal(m.created_at as string),
        },
      });
      counts.movements++;
    }

    if (tableExists(db, "payment_qr")) {
      for (const q of db.prepare("SELECT * FROM payment_qr ORDER BY id").all() as Row[]) {
        await prisma.paymentQr.create({
          data: {
            shopId,
            label: String(q.label),
            image: String(q.image),
            note: (q.note as string) ?? null,
            active: q.active === 1,
            sortOrder: Number(q.sort_order ?? 0),
            createdAt: parseLocal(q.created_at as string),
            updatedAt: parseLocal(q.updated_at as string),
          },
        });
        counts.qr++;
      }
    }
    db.close();

    // Photos move into the database; a hosted POS has no disk to keep them on.
    const uploads = path.join(DATA_DIR, "shops", code, "uploads");
    if (fs.existsSync(uploads)) {
      for (const filename of fs.readdirSync(uploads).filter((f) => !f.startsWith("."))) {
        const bytes = fs.readFileSync(path.join(uploads, filename));
        const ext = filename.split(".").pop()?.toLowerCase() ?? "";
        await prisma.image.create({
          data: {
            shopId,
            filename,
            contentType: contentTypes[ext] ?? "application/octet-stream",
            bytes,
            size: bytes.length,
          },
        });
        counts.images++;
      }
    }

    console.log(`[migrate] ${code}: done`);
  }

  console.log("\n[migrate] imported:");
  for (const [key, value] of Object.entries(counts)) console.log(`  ${key.padEnd(10)} ${value}`);
  console.log("\n[migrate] SQLite files were left untouched in data/.");
}

function tableExists(db: Database.Database, name: string): boolean {
  return !!db
    .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(name);
}

main()
  .catch((err) => {
    console.error("[migrate] failed:", err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
