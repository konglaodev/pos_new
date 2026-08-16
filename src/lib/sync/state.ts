import { getSystemDb } from "../systemDb";

/**
 * Watermarks for incremental pushes, kept locally so the shop can tell what it
 * has already reported without asking the cloud. Living in the system database
 * means one place to look regardless of how many shops there are.
 */
const SCHEMA = `
CREATE TABLE IF NOT EXISTS sync_state (
  scope          TEXT    NOT NULL,
  entity         TEXT    NOT NULL,
  last_id        INTEGER NOT NULL DEFAULT 0,
  last_synced_at TEXT,
  PRIMARY KEY (scope, entity)
);

CREATE TABLE IF NOT EXISTS sync_log (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  started_at  TEXT    NOT NULL,
  finished_at TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
  ok          INTEGER NOT NULL,
  pushed      TEXT,
  message     TEXT
);
`;

let ready = false;

function db() {
  const handle = getSystemDb();
  if (!ready) {
    handle.exec(SCHEMA);
    ready = true;
  }
  return handle;
}

/** Highest local row id already pushed for an append-only table. */
export function getWatermark(scope: string, entity: string): number {
  const row = db()
    .prepare("SELECT last_id FROM sync_state WHERE scope = ? AND entity = ?")
    .get(scope, entity) as { last_id: number } | undefined;
  return row?.last_id ?? 0;
}

export function setWatermark(scope: string, entity: string, lastId: number) {
  db()
    .prepare(
      `INSERT INTO sync_state (scope, entity, last_id, last_synced_at)
       VALUES (?, ?, ?, datetime('now','localtime'))
       ON CONFLICT(scope, entity) DO UPDATE SET
         last_id = excluded.last_id,
         last_synced_at = excluded.last_synced_at`,
    )
    .run(scope, entity, lastId);
}

export type SyncLogEntry = {
  id: number;
  started_at: string;
  finished_at: string;
  ok: number;
  pushed: string | null;
  message: string | null;
};

export function recordRun(args: {
  startedAt: string;
  ok: boolean;
  pushed: Record<string, number>;
  message?: string;
}) {
  db()
    .prepare("INSERT INTO sync_log (started_at, ok, pushed, message) VALUES (?, ?, ?, ?)")
    .run(args.startedAt, args.ok ? 1 : 0, JSON.stringify(args.pushed), args.message ?? null);

  // Keep the log short; it's a diagnostic aid, not an audit trail.
  db().prepare("DELETE FROM sync_log WHERE id <= (SELECT MAX(id) - 50 FROM sync_log)").run();
}

export function recentRuns(limit = 10): SyncLogEntry[] {
  return db()
    .prepare("SELECT * FROM sync_log ORDER BY id DESC LIMIT ?")
    .all(limit) as SyncLogEntry[];
}

/** Forget every watermark, so the next run re-pushes everything. */
export function resetWatermarks() {
  db().prepare("DELETE FROM sync_state").run();
}
