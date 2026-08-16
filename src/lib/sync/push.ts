import fs from "node:fs";
import path from "node:path";
import type { PoolClient } from "pg";
import { getSystemDb } from "../systemDb";
import { getShopDb } from "../db";
import { shopUploadDir } from "../paths";
import { contentTypeFor } from "../uploads";
import { ensureSchema, getPool } from "./pg";
import { ensureTargetMatches, getWatermark, recordRun, setWatermark } from "./state";

export type SyncResult = {
  ok: boolean;
  startedAt: string;
  durationMs: number;
  pushed: Record<string, number>;
  shops: string[];
  message?: string;
  /** True when the mirror changed and everything had to be re-sent. */
  retargeted?: boolean;
};

/** Postgres caps a statement at 65535 parameters; stay well clear of it. */
const MAX_PARAMS = 30_000;

/**
 * Insert-or-update a batch of rows, chunked so a big catalogue doesn't blow the
 * parameter limit. `key` columns identify the row; everything else is updated.
 */
async function upsert(
  client: PoolClient,
  table: string,
  columns: string[],
  rows: unknown[][],
  key: string[],
): Promise<number> {
  if (rows.length === 0) return 0;

  const updates = columns.filter((c) => !key.includes(c));
  const setClause = updates.length
    ? updates.map((c) => `${c} = EXCLUDED.${c}`).join(", ") + ", synced_at = now()"
    : "synced_at = now()";

  const perChunk = Math.max(1, Math.floor(MAX_PARAMS / columns.length));
  let written = 0;

  for (let i = 0; i < rows.length; i += perChunk) {
    const chunk = rows.slice(i, i + perChunk);
    const values = chunk
      .map(
        (_, r) =>
          `(${columns.map((_, c) => `$${r * columns.length + c + 1}`).join(", ")})`,
      )
      .join(", ");

    await client.query(
      `INSERT INTO ${table} (${columns.join(", ")}) VALUES ${values}
       ON CONFLICT (${key.join(", ")}) DO UPDATE SET ${setClause}`,
      chunk.flat(),
    );
    written += chunk.length;
  }
  return written;
}

/**
 * Remove mirror rows whose local row is gone. Small tables only — for
 * movements and sale items the cloud foreign keys cascade instead.
 */
async function reconcileDeletes(
  client: PoolClient,
  table: string,
  shopCode: string,
  liveIds: number[],
): Promise<number> {
  const res = await client.query(
    `DELETE FROM ${table} WHERE shop_code = $1 AND NOT (local_id = ANY($2::int[]))`,
    [shopCode, liveIds],
  );
  return res.rowCount ?? 0;
}

const bump = (into: Record<string, number>, key: string, n: number) => {
  if (n > 0) into[key] = (into[key] ?? 0) + n;
};

/** Push everything that has changed since the last successful run. */
export async function pushAll(options: { full?: boolean } = {}): Promise<SyncResult> {
  const startedAt = new Date().toISOString();
  const began = Date.now();
  const pushed: Record<string, number> = {};
  const shopCodes: string[] = [];
  let retargeted = false;

  // Connecting is itself the most likely failure — the shop's internet, a
  // wrong password, a sleeping cloud instance — so it has to happen inside the
  // guarded section, or those failures escape unlogged and look like success.
  let client: PoolClient | undefined;

  try {
    // Watermarks describe what one specific mirror already has. If the app is
    // now pointed at a different database, they must not be trusted — the new
    // mirror would silently never receive the existing sales.
    if (ensureTargetMatches(process.env.DATABASE_URL ?? "")) {
      retargeted = true;
    }

    await ensureSchema();
    client = await getPool().connect();

    const sys = getSystemDb();
    const shops = sys
      .prepare("SELECT * FROM shops ORDER BY id")
      .all() as Array<Record<string, unknown>>;

    await client.query("BEGIN");

    /* ------------------------------- shops ------------------------------- */
    bump(
      pushed,
      "shops",
      await upsert(
        client,
        "shops",
        [
          "code", "name", "address", "phone", "tax_id", "note",
          "currency", "active", "starts_at", "expires_at", "created_at", "updated_at",
        ],
        shops.map((s) => [
          s.code, s.name, s.address, s.phone, s.tax_id, s.note,
          s.currency, s.active === 1, s.starts_at, s.expires_at, s.created_at, s.updated_at,
        ]),
        ["code"],
      ),
    );

    const liveShopCodes = shops.map((s) => s.code as string);
    const removedShops = await client.query(
      "DELETE FROM shops WHERE NOT (code = ANY($1::text[]))",
      [liveShopCodes],
    );
    bump(pushed, "shops_removed", removedShops.rowCount ?? 0);

    /* ------------------------------- users ------------------------------- */
    // Password hashes are deliberately never sent: the mirror is for reporting,
    // and a leaked cloud database must not hand over anyone's credentials.
    const users = sys
      .prepare(
        `SELECT u.id, u.username, u.name, u.role, u.active, u.created_at, u.updated_at,
                (SELECT code FROM shops s WHERE s.id = u.shop_id) AS shop_code
         FROM users u ORDER BY u.id`,
      )
      .all() as Array<Record<string, unknown>>;

    bump(
      pushed,
      "users",
      await upsert(
        client,
        "users",
        ["local_id", "shop_code", "username", "name", "role", "active", "created_at", "updated_at"],
        users.map((u) => [
          u.id, u.shop_code, u.username, u.name, u.role, u.active === 1, u.created_at, u.updated_at,
        ]),
        ["local_id"],
      ),
    );
    const removedUsers = await client.query(
      "DELETE FROM users WHERE NOT (local_id = ANY($1::int[]))",
      [users.map((u) => u.id)],
    );
    bump(pushed, "users_removed", removedUsers.rowCount ?? 0);

    /* ----------------------------- per shop ------------------------------ */
    for (const shop of shops) {
      const code = shop.code as string;
      shopCodes.push(code);
      const shopDb = getShopDb(code);
      const mark = (entity: string) => (options.full ? 0 : getWatermark(code, entity));

      // Products — small enough to upsert wholesale, which also picks up edits
      // without needing to track updated_at.
      const products = shopDb.prepare("SELECT * FROM products ORDER BY id").all() as Array<
        Record<string, unknown>
      >;
      bump(
        pushed,
        "products",
        await upsert(
          client,
          "products",
          [
            "shop_code", "local_id", "sku", "name", "category", "unit", "cost_price",
            "price", "reorder_level", "description", "image", "active", "created_at", "updated_at",
          ],
          products.map((p) => [
            code, p.id, p.sku, p.name, p.category, p.unit, p.cost_price,
            p.price, p.reorder_level, p.description, p.image, p.active === 1,
            p.created_at, p.updated_at,
          ]),
          ["shop_code", "local_id"],
        ),
      );
      bump(
        pushed,
        "products_removed",
        await reconcileDeletes(client, "products", code, products.map((p) => p.id as number)),
      );

      // Stock movements — append-only, so a high-water mark is enough.
      const moveFrom = mark("stock_movements");
      const movements = shopDb
        .prepare("SELECT * FROM stock_movements WHERE id > ? ORDER BY id")
        .all(moveFrom) as Array<Record<string, unknown>>;
      bump(
        pushed,
        "stock_movements",
        await upsert(
          client,
          "stock_movements",
          ["shop_code", "local_id", "product_local_id", "type", "qty", "note", "sale_local_id", "created_at"],
          movements.map((m) => [code, m.id, m.product_id, m.type, m.qty, m.note, m.sale_id, m.created_at]),
          ["shop_code", "local_id"],
        ),
      );

      // Sales before their items, so the foreign key holds.
      const salesFrom = mark("sales");
      const sales = shopDb
        .prepare("SELECT * FROM sales WHERE id > ? ORDER BY id")
        .all(salesFrom) as Array<Record<string, unknown>>;
      bump(
        pushed,
        "sales",
        await upsert(
          client,
          "sales",
          [
            "shop_code", "local_id", "code", "subtotal", "discount", "total",
            "paid", "change_due", "payment_method", "cashier", "created_at",
          ],
          sales.map((s) => [
            code, s.id, s.code, s.subtotal, s.discount, s.total,
            s.paid, s.change_due, s.payment_method, s.cashier, s.created_at,
          ]),
          ["shop_code", "local_id"],
        ),
      );

      const itemsFrom = mark("sale_items");
      const items = shopDb
        .prepare("SELECT * FROM sale_items WHERE id > ? ORDER BY id")
        .all(itemsFrom) as Array<Record<string, unknown>>;
      bump(
        pushed,
        "sale_items",
        await upsert(
          client,
          "sale_items",
          ["shop_code", "local_id", "sale_local_id", "sku", "name", "price", "cost_price", "qty", "line_total"],
          items.map((i) => [code, i.id, i.sale_id, i.sku, i.name, i.price, i.cost_price, i.qty, i.line_total]),
          ["shop_code", "local_id"],
        ),
      );

      // Payment QR codes — tiny, so wholesale upsert plus reconcile.
      const qrCodes = shopDb.prepare("SELECT * FROM payment_qr ORDER BY id").all() as Array<
        Record<string, unknown>
      >;
      bump(
        pushed,
        "payment_qr",
        await upsert(
          client,
          "payment_qr",
          ["shop_code", "local_id", "label", "image", "note", "active", "sort_order", "created_at", "updated_at"],
          qrCodes.map((q) => [
            code, q.id, q.label, q.image, q.note, q.active === 1, q.sort_order, q.created_at, q.updated_at,
          ]),
          ["shop_code", "local_id"],
        ),
      );
      bump(
        pushed,
        "payment_qr_removed",
        await reconcileDeletes(client, "payment_qr", code, qrCodes.map((q) => q.id as number)),
      );

      // Stock is derived locally from the movement ledger; derive it the same
      // way in the mirror so the two can never drift apart.
      await client.query(
        `UPDATE products p
            SET stock = COALESCE(m.total, 0)
           FROM (SELECT product_local_id, SUM(qty) AS total
                   FROM stock_movements WHERE shop_code = $1
                  GROUP BY product_local_id) m
          WHERE p.shop_code = $1 AND p.local_id = m.product_local_id`,
        [code],
      );
      await client.query(
        `UPDATE products p SET stock = 0
          WHERE p.shop_code = $1
            AND NOT EXISTS (SELECT 1 FROM stock_movements m
                             WHERE m.shop_code = $1 AND m.product_local_id = p.local_id)`,
        [code],
      );

      bump(pushed, "images", await pushImages(client, code));

      // Watermarks advance only once the whole shop has committed.
      const lastId = (rows: Array<Record<string, unknown>>, fallback: number) =>
        rows.length ? (rows[rows.length - 1].id as number) : fallback;

      setWatermark(code, "stock_movements", lastId(movements, moveFrom));
      setWatermark(code, "sales", lastId(sales, salesFrom));
      setWatermark(code, "sale_items", lastId(items, itemsFrom));
    }

    await client.query(
      "INSERT INTO sync_runs (started_at, ok, pushed) VALUES ($1, TRUE, $2)",
      [startedAt, JSON.stringify(pushed)],
    );
    await client.query("COMMIT");

    const result: SyncResult = {
      ok: true,
      startedAt,
      durationMs: Date.now() - began,
      pushed,
      shops: shopCodes,
      retargeted,
    };
    recordRun({ startedAt, ok: true, pushed });
    return result;
  } catch (err) {
    // client is undefined when the failure was connecting in the first place.
    await client?.query("ROLLBACK").catch(() => {});
    const message = err instanceof Error ? err.message : String(err);
    recordRun({ startedAt, ok: false, pushed, message });
    return {
      ok: false,
      startedAt,
      durationMs: Date.now() - began,
      pushed: {},
      shops: shopCodes,
      message,
    };
  } finally {
    client?.release();
  }
}

/**
 * Upload photo and QR files the mirror doesn't have yet. Filenames are UUIDs
 * and never reused, so anything already up there is unchanged by definition.
 */
async function pushImages(client: PoolClient, shopCode: string): Promise<number> {
  const dir = shopUploadDir(shopCode);
  if (!fs.existsSync(dir)) return 0;

  const local = fs.readdirSync(dir).filter((f) => !f.startsWith("."));
  const existing = await client.query<{ filename: string }>(
    "SELECT filename FROM images WHERE shop_code = $1",
    [shopCode],
  );
  const have = new Set(existing.rows.map((r) => r.filename));

  let uploaded = 0;
  for (const filename of local) {
    if (have.has(filename)) continue;
    const bytes = fs.readFileSync(path.join(dir, filename));
    await client.query(
      `INSERT INTO images (shop_code, filename, content_type, bytes, size)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (shop_code, filename) DO NOTHING`,
      [shopCode, filename, contentTypeFor(filename), bytes, bytes.length],
    );
    uploaded++;
  }

  // Drop mirrored images whose local file is gone (replaced or deleted photos).
  await client.query(
    "DELETE FROM images WHERE shop_code = $1 AND NOT (filename = ANY($2::text[]))",
    [shopCode, local],
  );

  return uploaded;
}
