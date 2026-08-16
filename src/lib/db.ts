import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { assertShopCode, shopDbPath } from "./paths";

/**
 * Each shop gets its own SQLite file under data/shops/<CODE>/pos.db.
 * Isolation is physical, so no query can reach another shop's rows.
 * Users and sessions live in the central system database, not here.
 */
const SCHEMA = `
CREATE TABLE IF NOT EXISTS products (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  sku           TEXT    NOT NULL UNIQUE,
  name          TEXT    NOT NULL,
  category      TEXT,
  unit          TEXT    NOT NULL DEFAULT 'ອັນ',
  cost_price    REAL    NOT NULL DEFAULT 0,
  price         REAL    NOT NULL DEFAULT 0,
  reorder_level REAL    NOT NULL DEFAULT 0,
  description   TEXT,
  image         TEXT,
  active        INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at    TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS sales (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  code           TEXT    NOT NULL UNIQUE,
  subtotal       REAL    NOT NULL DEFAULT 0,
  discount       REAL    NOT NULL DEFAULT 0,
  total          REAL    NOT NULL DEFAULT 0,
  paid           REAL    NOT NULL DEFAULT 0,
  change_due     REAL    NOT NULL DEFAULT 0,
  payment_method TEXT    NOT NULL DEFAULT 'cash',
  user_id        INTEGER,
  cashier        TEXT,
  created_at     TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS sale_items (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  sale_id    INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  sku        TEXT    NOT NULL,
  name       TEXT    NOT NULL,
  price      REAL    NOT NULL,
  cost_price REAL    NOT NULL DEFAULT 0,
  qty        REAL    NOT NULL,
  line_total REAL    NOT NULL
);

-- Single source of truth for stock. qty is signed: + adds, - removes.
CREATE TABLE IF NOT EXISTS stock_movements (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  type       TEXT    NOT NULL CHECK (type IN ('in','out','adjust','sale','return')),
  qty        REAL    NOT NULL,
  note       TEXT,
  sale_id    INTEGER REFERENCES sales(id) ON DELETE SET NULL,
  created_at TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

-- Bank / wallet QR images the customer scans to pay.
CREATE TABLE IF NOT EXISTS payment_qr (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  label      TEXT    NOT NULL,
  image      TEXT    NOT NULL,
  note       TEXT,
  active     INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE INDEX IF NOT EXISTS idx_products_name     ON products(name);
CREATE INDEX IF NOT EXISTS idx_movements_product ON stock_movements(product_id);
CREATE INDEX IF NOT EXISTS idx_movements_created ON stock_movements(created_at);
CREATE INDEX IF NOT EXISTS idx_sale_items_sale   ON sale_items(sale_id);
CREATE INDEX IF NOT EXISTS idx_sales_created     ON sales(created_at);
`;

type GlobalWithDbs = typeof globalThis & { __posShopDbs?: Map<string, Database.Database> };
const g = globalThis as GlobalWithDbs;
const cache = (g.__posShopDbs ??= new Map());

/** Open (and if needed create) the database for one shop. */
export function getShopDb(code: string): Database.Database {
  assertShopCode(code);
  const cached = cache.get(code);
  if (cached && cached.open) return cached;

  const file = shopDbPath(code);
  fs.mkdirSync(path.dirname(file), { recursive: true });

  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(SCHEMA);
  migrate(db);

  cache.set(code, db);
  return db;
}

/** Close a shop's handle — needed before deleting or moving its files. */
export function closeShopDb(code: string) {
  const db = cache.get(code);
  if (db?.open) {
    try {
      db.pragma("wal_checkpoint(TRUNCATE)");
    } catch {
      /* nothing to checkpoint */
    }
    db.close();
  }
  cache.delete(code);
}

/** Bring a shop database created by an older version up to date. */
function migrate(db: Database.Database) {
  const columnsOf = (table: string) =>
    (db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map(
      (c) => c.name,
    );

  const products = columnsOf("products");
  if (!products.includes("image")) db.exec("ALTER TABLE products ADD COLUMN image TEXT");

  const sales = columnsOf("sales");
  if (!sales.includes("user_id")) db.exec("ALTER TABLE sales ADD COLUMN user_id INTEGER");
  if (!sales.includes("cashier")) db.exec("ALTER TABLE sales ADD COLUMN cashier TEXT");
}

/** Starter catalogue for a brand-new shop, so the POS isn't empty on day one. */
export function seedDemoProducts(db: Database.Database) {
  const { n } = db.prepare("SELECT COUNT(*) AS n FROM products").get() as { n: number };
  if (n > 0) return;

  const rows: Array<[string, string, string, string, number, number, number, number]> = [
    ["8851013101234", "ນ້ຳດື່ມ ຕີງໄຫ 600ml", "ເຄື່ອງດື່ມ", "ຂວດ", 2500, 4000, 24, 120],
    ["8850001001100", "ເປັບຊີ ກະປ໋ອງ 325ml", "ເຄື່ອງດື່ມ", "ກະປ໋ອງ", 6000, 8000, 24, 96],
    ["8851959132012", "ນົມສົດ ໂຟຣໂມສ 200ml", "ເຄື່ອງດື່ມ", "ກ່ອງ", 5500, 8000, 12, 40],
    ["8850987654321", "ມາມ່າ ລົດຕົ້ມຍຳ", "ອາຫານແຫ້ງ", "ຫໍ່", 3000, 5000, 30, 150],
    ["8851234500019", "ເຂົ້າໜົມ ລາຍສ໌ ລົດດັ້ງເດີມ", "ຂະໜົມ", "ຖົງ", 8000, 12000, 20, 60],
    ["8858888000023", "ກາເຟ ດາວ 3in1 (20 ຊອງ)", "ເຄື່ອງດື່ມ", "ຫໍ່", 25000, 35000, 10, 24],
    ["8851111222333", "ນ້ຳມັນພືດ ໄກ່ຫອມ 1L", "ເຄື່ອງປຸງ", "ຂວດ", 28000, 38000, 6, 18],
    ["8852222333444", "ນ້ຳປາ ແມ່ຄົວ 700ml", "ເຄື່ອງປຸງ", "ຂວດ", 12000, 18000, 6, 8],
    ["8853333444555", "ເຂົ້າສານ ຫອມມະລິ 5kg", "ເຂົ້າສານ", "ຖົງ", 75000, 95000, 5, 12],
    ["8854444555666", "ຢາສີຟັນ ຄໍເກດ 150g", "ຂອງໃຊ້", "ຫຼອດ", 15000, 22000, 8, 5],
    ["8855555666777", "ສະບູ່ ລັກສ໌ 90g", "ຂອງໃຊ້", "ກ້ອນ", 6000, 9000, 12, 36],
    ["8856666777888", "ເຈ້ຍອະນາໄມ ຊິວເຟຣຊ (6 ມ້ວນ)", "ຂອງໃຊ້", "ຫໍ່", 22000, 30000, 6, 3],
  ];

  const insertProduct = db.prepare(
    `INSERT INTO products (sku, name, category, unit, cost_price, price, reorder_level)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertMovement = db.prepare(
    `INSERT INTO stock_movements (product_id, type, qty, note)
     VALUES (?, 'in', ?, 'ຍອດຍົກມາເລີ່ມຕົ້ນ')`,
  );

  db.transaction(() => {
    for (const [sku, name, category, unit, cost, price, reorder, stock] of rows) {
      const res = insertProduct.run(sku, name, category, unit, cost, price, reorder);
      insertMovement.run(res.lastInsertRowid as number, stock);
    }
  })();
}
