import { randomUUID } from "node:crypto";
import { prisma } from "./prisma";

/**
 * Product photos and payment QR images live in PostgreSQL.
 *
 * A hosted POS has no persistent filesystem to write to, and keeping the bytes
 * beside the rows means one backup covers everything and a shop's images are
 * removed with the shop by the same cascade.
 */
const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

/** Only ever accept names this module generated — blocks path-style tricks. */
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

export async function saveUpload(shopId: number, file: File): Promise<string> {
  const ext = EXT_BY_TYPE[file.type];
  if (!ext) throw new Error("ຮອງຮັບສະເພາະໄຟລ໌ຮູບ JPG, PNG, WEBP ຫຼື GIF");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("ຮູບໃຫຍ່ເກີນໄປ (ສູງສຸດ 4MB)");

  const filename = `${randomUUID()}.${ext}`;
  const bytes = Buffer.from(await file.arrayBuffer());

  await prisma.image.create({
    data: { shopId, filename, contentType: file.type, bytes, size: bytes.length },
  });
  return filename;
}

export async function readUpload(
  shopId: number,
  name: string,
): Promise<{ bytes: Buffer; contentType: string } | null> {
  if (!isSafeName(name)) return null;

  const row = await prisma.image.findUnique({
    where: { shopId_filename: { shopId, filename: name } },
  });
  if (!row) return null;

  return { bytes: Buffer.from(row.bytes), contentType: row.contentType };
}

/** Best-effort cleanup — a missing image must never break a product update. */
export async function deleteUpload(shopId: number, name: string | null | undefined) {
  if (!name || !isSafeName(name)) return;
  await prisma.image
    .delete({ where: { shopId_filename: { shopId, filename: name } } })
    .catch(() => {
      /* already gone */
    });
}
