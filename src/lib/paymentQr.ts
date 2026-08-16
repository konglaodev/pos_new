import { getShopDb } from "./db";
import { deleteUpload } from "./uploads";

/** A bank or wallet QR image the customer scans to pay. */
export type PaymentQr = {
  id: number;
  label: string;
  image: string;
  note: string | null;
  active: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export class QrError extends Error {}

export function listPaymentQr(shop: string, onlyActive = false): PaymentQr[] {
  return getShopDb(shop)
    .prepare(
      `SELECT * FROM payment_qr ${onlyActive ? "WHERE active = 1" : ""}
       ORDER BY sort_order, id`,
    )
    .all() as PaymentQr[];
}

export function getPaymentQr(shop: string, id: number): PaymentQr | undefined {
  return getShopDb(shop).prepare("SELECT * FROM payment_qr WHERE id = ?").get(id) as
    | PaymentQr
    | undefined;
}

export function createPaymentQr(
  shop: string,
  input: { label: string; image: string; note?: string | null; active?: boolean },
): PaymentQr {
  const db = getShopDb(shop);
  if (!input.label?.trim()) throw new QrError("ກະລຸນາປ້ອນຊື່ QR (ເຊັ່ນ BCEL One)");
  if (!input.image?.trim()) throw new QrError("ກະລຸນາອັບໂຫຼດຮູບ QR");

  // New codes go to the end of the list.
  const { next } = db
    .prepare("SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM payment_qr")
    .get() as { next: number };

  const res = db
    .prepare(
      "INSERT INTO payment_qr (label, image, note, active, sort_order) VALUES (?, ?, ?, ?, ?)",
    )
    .run(
      input.label.trim(),
      input.image.trim(),
      input.note?.trim() || null,
      input.active === false ? 0 : 1,
      next,
    );

  return getPaymentQr(shop, res.lastInsertRowid as number)!;
}

export function updatePaymentQr(
  shop: string,
  id: number,
  input: { label?: string; image?: string; note?: string | null; active?: boolean },
): PaymentQr | undefined {
  const db = getShopDb(shop);
  const current = getPaymentQr(shop, id);
  if (!current) return undefined;

  const image = input.image?.trim() || current.image;

  db.prepare(
    `UPDATE payment_qr SET label = @label, image = @image, note = @note, active = @active,
       updated_at = datetime('now','localtime')
     WHERE id = @id`,
  ).run({
    id,
    label: (input.label ?? current.label).trim() || current.label,
    image,
    note: input.note !== undefined ? input.note?.trim() || null : current.note,
    active: input.active === undefined ? current.active : input.active ? 1 : 0,
  });

  // The replaced picture is unreachable once the row no longer points at it.
  if (current.image !== image) deleteUpload(shop, current.image);

  return getPaymentQr(shop, id);
}

export function deletePaymentQr(shop: string, id: number): boolean {
  const db = getShopDb(shop);
  const current = getPaymentQr(shop, id);
  if (!current) return false;

  const removed = db.prepare("DELETE FROM payment_qr WHERE id = ?").run(id).changes > 0;
  if (removed) deleteUpload(shop, current.image);
  return removed;
}

/** Persist a new display order from a list of ids. */
export function reorderPaymentQr(shop: string, ids: number[]) {
  const db = getShopDb(shop);
  const update = db.prepare("UPDATE payment_qr SET sort_order = ? WHERE id = ?");
  db.transaction(() => {
    ids.forEach((id, index) => update.run(index + 1, id));
  })();
}
