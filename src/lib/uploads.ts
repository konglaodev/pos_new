import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { shopUploadDir } from "./paths";

/**
 * Product photos live in each shop's own folder alongside its database, so a
 * single backup of data/shops/<CODE>/ captures everything and one shop can
 * never serve another's images. Served back through /api/uploads/[file].
 */
const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

/** Only ever accept names this module generated — blocks path traversal. */
const SAFE_NAME = /^[a-f0-9-]{36}\.(jpg|png|webp|gif)$/;

export function isSafeName(name: string): boolean {
  return SAFE_NAME.test(name);
}

export function contentTypeFor(name: string): string {
  const ext = name.split(".").pop();
  return (
    Object.entries(EXT_BY_TYPE).find(([, e]) => e === ext)?.[0] ?? "application/octet-stream"
  );
}

export async function saveUpload(shop: string, file: File): Promise<string> {
  const ext = EXT_BY_TYPE[file.type];
  if (!ext) throw new Error("ຮອງຮັບສະເພາະໄຟລ໌ຮູບ JPG, PNG, WEBP ຫຼື GIF");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("ຮູບໃຫຍ່ເກີນໄປ (ສູງສຸດ 4MB)");

  const dir = shopUploadDir(shop);
  fs.mkdirSync(dir, { recursive: true });
  const name = `${randomUUID()}.${ext}`;
  await fs.promises.writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  return name;
}

export function readUpload(shop: string, name: string): Buffer | null {
  if (!isSafeName(name)) return null;
  const file = path.join(shopUploadDir(shop), name);
  return fs.existsSync(file) ? fs.readFileSync(file) : null;
}

/** Best-effort cleanup — a missing file must never break a product update. */
export function deleteUpload(shop: string, name: string | null | undefined): void {
  if (!name || !isSafeName(name)) return;
  try {
    fs.unlinkSync(path.join(shopUploadDir(shop), name));
  } catch {
    /* already gone */
  }
}
