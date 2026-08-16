import { Pool } from "pg";

/**
 * Connection to the online mirror. The shops keep selling from local SQLite;
 * this database is a push target for reporting and off-site backup, so a
 * failure here must never be allowed to break a sale.
 */
export class SyncNotConfigured extends Error {
  constructor() {
    super("ຍັງບໍ່ໄດ້ຕັ້ງຄ່າຖານຂໍ້ມູນອອນລາຍ (DATABASE_URL)");
  }
}

let pool: Pool | null = null;

export function isSyncConfigured(): boolean {
  return !!process.env.DATABASE_URL;
}

/**
 * Managed providers (Prisma, Supabase, Neon, Railway) need TLS; a local
 * instance has none. Most of them already say so via `sslmode=` in the URL
 * they hand you, so honour that and treat DATABASE_SSL as an override for
 * providers that don't.
 */
function sslConfig(url: string) {
  const mode = /[?&]sslmode=([^&]+)/.exec(url)?.[1];
  const wanted =
    process.env.DATABASE_SSL === "true" ||
    (mode !== undefined && mode !== "disable" && process.env.DATABASE_SSL !== "false");

  // Hosted Postgres commonly presents a chain Node doesn't ship a root for;
  // the connection is still encrypted, we just don't verify the issuer.
  return wanted ? { rejectUnauthorized: false } : undefined;
}

export function getPool(): Pool {
  const url = process.env.DATABASE_URL;
  if (!url) throw new SyncNotConfigured();
  if (pool) return pool;

  pool = new Pool({
    connectionString: url,
    ssl: sslConfig(url),
    max: 4,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 30_000,
  });

  // A dropped idle connection must not take the process down with it.
  pool.on("error", (err) => console.error("[sync] idle pg client error:", err.message));

  return pool;
}

export async function closePool() {
  await pool?.end();
  pool = null;
}

/**
 * The mirror schema. Every table is keyed by (shop_code, local_id) because the
 * shops each have their own SQLite file and reuse the same row ids — sale #1
 * exists in every shop and means something different in each.
 */
const SCHEMA = `
CREATE TABLE IF NOT EXISTS shops (
  code        TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  address     TEXT,
  phone       TEXT,
  tax_id      TEXT,
  note        TEXT,
  currency    TEXT NOT NULL DEFAULT 'LAK',
  active      BOOLEAN NOT NULL DEFAULT TRUE,
  starts_at   DATE,
  expires_at  DATE,
  created_at  TIMESTAMP,
  updated_at  TIMESTAMP,
  synced_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  shop_code  TEXT REFERENCES shops(code) ON DELETE CASCADE,
  local_id   INTEGER NOT NULL,
  username   TEXT NOT NULL,
  name       TEXT NOT NULL,
  role       TEXT NOT NULL,
  active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP,
  updated_at TIMESTAMP,
  synced_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (local_id)
);

CREATE TABLE IF NOT EXISTS products (
  shop_code     TEXT NOT NULL REFERENCES shops(code) ON DELETE CASCADE,
  local_id      INTEGER NOT NULL,
  sku           TEXT NOT NULL,
  name          TEXT NOT NULL,
  category      TEXT,
  unit          TEXT,
  cost_price    NUMERIC(14,2) NOT NULL DEFAULT 0,
  price         NUMERIC(14,2) NOT NULL DEFAULT 0,
  reorder_level NUMERIC(14,2) NOT NULL DEFAULT 0,
  description   TEXT,
  image         TEXT,
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  stock         NUMERIC(14,2) NOT NULL DEFAULT 0,
  created_at    TIMESTAMP,
  updated_at    TIMESTAMP,
  synced_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (shop_code, local_id)
);

CREATE TABLE IF NOT EXISTS sales (
  shop_code      TEXT NOT NULL REFERENCES shops(code) ON DELETE CASCADE,
  local_id       INTEGER NOT NULL,
  code           TEXT NOT NULL,
  subtotal       NUMERIC(14,2) NOT NULL DEFAULT 0,
  discount       NUMERIC(14,2) NOT NULL DEFAULT 0,
  total          NUMERIC(14,2) NOT NULL DEFAULT 0,
  paid           NUMERIC(14,2) NOT NULL DEFAULT 0,
  change_due     NUMERIC(14,2) NOT NULL DEFAULT 0,
  payment_method TEXT,
  cashier        TEXT,
  created_at     TIMESTAMP,
  synced_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (shop_code, local_id)
);

CREATE TABLE IF NOT EXISTS sale_items (
  shop_code     TEXT NOT NULL,
  local_id      INTEGER NOT NULL,
  sale_local_id INTEGER NOT NULL,
  sku           TEXT NOT NULL,
  name          TEXT NOT NULL,
  price         NUMERIC(14,2) NOT NULL DEFAULT 0,
  cost_price    NUMERIC(14,2) NOT NULL DEFAULT 0,
  qty           NUMERIC(14,2) NOT NULL DEFAULT 0,
  line_total    NUMERIC(14,2) NOT NULL DEFAULT 0,
  synced_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (shop_code, local_id),
  FOREIGN KEY (shop_code, sale_local_id) REFERENCES sales(shop_code, local_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS stock_movements (
  shop_code        TEXT NOT NULL,
  local_id         INTEGER NOT NULL,
  product_local_id INTEGER NOT NULL,
  type             TEXT NOT NULL,
  qty              NUMERIC(14,2) NOT NULL DEFAULT 0,
  note             TEXT,
  sale_local_id    INTEGER,
  created_at       TIMESTAMP,
  synced_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (shop_code, local_id),
  -- Deleting a product locally cascades here too, so the mirror stays consistent
  -- without having to track individual movement deletions.
  FOREIGN KEY (shop_code, product_local_id) REFERENCES products(shop_code, local_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS payment_qr (
  shop_code  TEXT NOT NULL REFERENCES shops(code) ON DELETE CASCADE,
  local_id   INTEGER NOT NULL,
  label      TEXT NOT NULL,
  image      TEXT NOT NULL,
  note       TEXT,
  active     BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP,
  updated_at TIMESTAMP,
  synced_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (shop_code, local_id)
);

CREATE TABLE IF NOT EXISTS images (
  shop_code    TEXT NOT NULL REFERENCES shops(code) ON DELETE CASCADE,
  filename     TEXT NOT NULL,
  content_type TEXT NOT NULL,
  bytes        BYTEA NOT NULL,
  size         INTEGER NOT NULL,
  synced_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (shop_code, filename)
);

/** One row per completed run, so you can see from the cloud when a shop last reported in. */
CREATE TABLE IF NOT EXISTS sync_runs (
  id          BIGSERIAL PRIMARY KEY,
  started_at  TIMESTAMPTZ NOT NULL,
  finished_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ok          BOOLEAN NOT NULL,
  pushed      JSONB,
  message     TEXT
);

CREATE INDEX IF NOT EXISTS idx_sales_shop_created ON sales(shop_code, created_at);
CREATE INDEX IF NOT EXISTS idx_sale_items_sale    ON sale_items(shop_code, sale_local_id);
CREATE INDEX IF NOT EXISTS idx_movements_product  ON stock_movements(shop_code, product_local_id);
CREATE INDEX IF NOT EXISTS idx_products_shop_sku  ON products(shop_code, sku);
`;

let schemaReady = false;

export async function ensureSchema(): Promise<void> {
  if (schemaReady) return;
  await getPool().query(SCHEMA);
  schemaReady = true;
}
