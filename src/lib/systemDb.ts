import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import {
  DATA_DIR,
  LEGACY_DB_PATH,
  LEGACY_UPLOAD_DIR,
  SHOPS_DIR,
  SYSTEM_DB_PATH,
  shopDbPath,
  shopDir,
  shopUploadDir,
} from "./paths";
import { hashPassword } from "./password";

/**
 * The central register: which shops exist, who may log in, and until when.
 * Shop *contents* (products, sales, stock) live in per-shop databases.
 */
const SCHEMA = `
CREATE TABLE IF NOT EXISTS shops (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  code       TEXT    NOT NULL COLLATE NOCASE UNIQUE,
  name       TEXT    NOT NULL,
  address    TEXT,
  phone      TEXT,
  tax_id     TEXT,
  note       TEXT,
  -- Display currency only; amounts are never converted.
  currency   TEXT    NOT NULL DEFAULT 'LAK',
  -- Manual on/off switch, independent of the expiry date.
  active     INTEGER NOT NULL DEFAULT 1,
  starts_at  TEXT    NOT NULL DEFAULT (date('now','localtime')),
  expires_at TEXT    NOT NULL,
  created_at TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT    NOT NULL COLLATE NOCASE UNIQUE,
  password_hash TEXT    NOT NULL,
  name          TEXT    NOT NULL,
  role          TEXT    NOT NULL CHECK (role IN ('superadmin','admin','owner','seller')),
  -- NULL only for superadmins, who belong to no shop.
  shop_id       INTEGER REFERENCES shops(id) ON DELETE CASCADE,
  active        INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at    TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT    PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT    NOT NULL,
  created_at TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE INDEX IF NOT EXISTS idx_users_shop    ON users(shop_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
`;

export const DEFAULT_SUPERADMIN = {
  username: "superadmin",
  password: "super123",
  name: "ຜູ້ດູແລລະບົບໃຫຍ່",
};

type GlobalWithSys = typeof globalThis & { __posSystemDb?: Database.Database };
const g = globalThis as GlobalWithSys;

export function getSystemDb(): Database.Database {
  if (g.__posSystemDb?.open) return g.__posSystemDb;

  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(SHOPS_DIR, { recursive: true });

  const db = new Database(SYSTEM_DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(SCHEMA);

  migrateSystem(db);
  adoptLegacyShop(db);
  seedSuperadmin(db);

  g.__posSystemDb = db;
  return db;
}

/** Bring a system database created by an older version up to date. */
function migrateSystem(db: Database.Database) {
  const columns = (db.prepare("PRAGMA table_info(shops)").all() as Array<{ name: string }>).map(
    (c) => c.name,
  );
  if (!columns.includes("currency")) {
    db.exec("ALTER TABLE shops ADD COLUMN currency TEXT NOT NULL DEFAULT 'LAK'");
  }
}

function seedSuperadmin(db: Database.Database) {
  const { n } = db
    .prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'superadmin'")
    .get() as { n: number };
  if (n > 0) return;

  db.prepare(
    "INSERT INTO users (username, password_hash, name, role, shop_id) VALUES (?, ?, ?, 'superadmin', NULL)",
  ).run(
    DEFAULT_SUPERADMIN.username,
    hashPassword(DEFAULT_SUPERADMIN.password),
    DEFAULT_SUPERADMIN.name,
  );
}

/**
 * One-time upgrade from the single-shop layout. Moves data/pos.db and
 * data/uploads/ into data/shops/SHOP-001/, and lifts that database's users
 * into the central register. Runs only when there is something to move and
 * no shops are registered yet, so it can never run twice.
 */
function adoptLegacyShop(db: Database.Database) {
  const { n } = db.prepare("SELECT COUNT(*) AS n FROM shops").get() as { n: number };
  if (n > 0) return;
  if (!fs.existsSync(LEGACY_DB_PATH)) return;

  const code = "SHOP-001";
  const target = shopDbPath(code);
  fs.mkdirSync(shopDir(code), { recursive: true });

  // Fold the WAL back into the main file so moving one file moves everything.
  const legacy = new Database(LEGACY_DB_PATH);
  legacy.pragma("wal_checkpoint(TRUNCATE)");
  const legacyUsers = tableExists(legacy, "users")
    ? (legacy
        .prepare("SELECT username, password_hash, name, role, active FROM users")
        .all() as Array<{
        username: string;
        password_hash: string;
        name: string;
        role: string;
        active: number;
      }>)
    : [];
  legacy.close();

  fs.renameSync(LEGACY_DB_PATH, target);
  for (const suffix of ["-wal", "-shm"]) {
    const stray = LEGACY_DB_PATH + suffix;
    if (fs.existsSync(stray)) fs.rmSync(stray, { force: true });
  }
  if (fs.existsSync(LEGACY_UPLOAD_DIR)) {
    fs.renameSync(LEGACY_UPLOAD_DIR, shopUploadDir(code));
  }

  // A year of runway, so an upgrade never locks the existing shop out.
  const shopId = db
    .prepare(
      `INSERT INTO shops (code, name, note, expires_at)
       VALUES (?, ?, ?, date('now','localtime','+365 days'))`,
    )
    .run(code, "ຮ້ານຄ້າ ຕົວຢ່າງ", "ຍ້າຍມາຈາກລະບົບຮ້ານດຽວ").lastInsertRowid as number;

  const insertUser = db.prepare(
    "INSERT INTO users (username, password_hash, name, role, shop_id, active) VALUES (?, ?, ?, ?, ?, ?)",
  );
  for (const u of legacyUsers) {
    const role = ["admin", "owner", "seller"].includes(u.role) ? u.role : "seller";
    insertUser.run(u.username, u.password_hash, u.name, role, shopId, u.active);
  }

  // Users and sessions are centralised now; drop the stale copies.
  const moved = new Database(target);
  moved.exec("DROP TABLE IF EXISTS sessions; DROP TABLE IF EXISTS users;");
  moved.close();

  console.log(
    `[pos] migrated single-shop data into ${path.relative(process.cwd(), shopDir(code))} ` +
      `(${legacyUsers.length} users adopted)`,
  );
}

function tableExists(db: Database.Database, name: string): boolean {
  return !!db
    .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(name);
}
