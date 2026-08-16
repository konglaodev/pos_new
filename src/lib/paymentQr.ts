import { prisma } from "./prisma";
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

type QrRow = {
  id: number;
  label: string;
  image: string;
  note: string | null;
  active: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
};

const shape = (r: QrRow): PaymentQr => ({
  id: r.id,
  label: r.label,
  image: r.image,
  note: r.note,
  active: r.active ? 1 : 0,
  sort_order: r.sortOrder,
  created_at: r.createdAt.toISOString(),
  updated_at: r.updatedAt.toISOString(),
});

export async function listPaymentQr(shopId: number, onlyActive = false): Promise<PaymentQr[]> {
  const rows = await prisma.paymentQr.findMany({
    where: { shopId, ...(onlyActive ? { active: true } : {}) },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
  });
  return rows.map(shape);
}

export async function getPaymentQr(shopId: number, id: number): Promise<PaymentQr | undefined> {
  const row = await prisma.paymentQr.findFirst({ where: { id, shopId } });
  return row ? shape(row) : undefined;
}

export async function createPaymentQr(
  shopId: number,
  input: { label: string; image: string; note?: string | null; active?: boolean },
): Promise<PaymentQr> {
  if (!input.label?.trim()) throw new QrError("ກະລຸນາປ້ອນຊື່ QR (ເຊັ່ນ BCEL One)");
  if (!input.image?.trim()) throw new QrError("ກະລຸນາອັບໂຫຼດຮູບ QR");

  // New codes go to the end of the list.
  const last = await prisma.paymentQr.aggregate({ where: { shopId }, _max: { sortOrder: true } });

  const row = await prisma.paymentQr.create({
    data: {
      shopId,
      label: input.label.trim(),
      image: input.image.trim(),
      note: input.note?.trim() || null,
      active: input.active !== false,
      sortOrder: (last._max.sortOrder ?? 0) + 1,
    },
  });
  return shape(row);
}

export async function updatePaymentQr(
  shopId: number,
  id: number,
  input: { label?: string; image?: string; note?: string | null; active?: boolean },
): Promise<PaymentQr | undefined> {
  const current = await prisma.paymentQr.findFirst({ where: { id, shopId } });
  if (!current) return undefined;

  const image = input.image?.trim() || current.image;

  const row = await prisma.paymentQr.update({
    where: { id },
    data: {
      label: (input.label ?? current.label).trim() || current.label,
      image,
      note: input.note !== undefined ? input.note?.trim() || null : current.note,
      active: input.active === undefined ? current.active : input.active,
    },
  });

  // The replaced picture is unreachable once the row no longer points at it.
  if (current.image !== image) await deleteUpload(shopId, current.image);

  return shape(row);
}

export async function deletePaymentQr(shopId: number, id: number): Promise<boolean> {
  const current = await prisma.paymentQr.findFirst({ where: { id, shopId } });
  if (!current) return false;

  await prisma.paymentQr.delete({ where: { id } });
  await deleteUpload(shopId, current.image);
  return true;
}

/** Persist a new display order from a list of ids. */
export async function reorderPaymentQr(shopId: number, ids: number[]) {
  await prisma.$transaction(
    ids.map((id, index) =>
      prisma.paymentQr.updateMany({ where: { id, shopId }, data: { sortOrder: index + 1 } }),
    ),
  );
}
