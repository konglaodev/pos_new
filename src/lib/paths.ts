import path from "node:path";

export const DATA_DIR = process.env.POS_DATA_DIR ?? path.join(process.cwd(), "data");
export const SHOPS_DIR = path.join(DATA_DIR, "shops");
export const SYSTEM_DB_PATH = path.join(DATA_DIR, "system.db");

/** Layout used before multi-shop support, kept for the one-time migration. */
export const LEGACY_DB_PATH = path.join(DATA_DIR, "pos.db");
export const LEGACY_UPLOAD_DIR = path.join(DATA_DIR, "uploads");

/**
 * Shop codes become directory names, so they are strictly validated:
 * uppercase letters, digits and dashes only. That makes traversal impossible.
 */
export const SHOP_CODE_RE = /^[A-Z0-9][A-Z0-9-]{1,19}$/;

export function assertShopCode(code: string): string {
  if (!SHOP_CODE_RE.test(code)) throw new Error(`Invalid shop code: ${code}`);
  return code;
}

export function shopDir(code: string): string {
  return path.join(SHOPS_DIR, assertShopCode(code));
}

export function shopDbPath(code: string): string {
  return path.join(shopDir(code), "pos.db");
}

export function shopUploadDir(code: string): string {
  return path.join(shopDir(code), "uploads");
}
