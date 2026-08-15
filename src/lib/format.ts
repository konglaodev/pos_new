/** Shared formatting helpers. Safe to import from client components. */

const NUM = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

/** 15000 -> "15,000 ₭" */
export function kip(n: number | null | undefined): string {
  return `${NUM.format(Math.round(((n ?? 0) + Number.EPSILON) * 100) / 100)} ₭`;
}

/** Same as kip() but without the currency mark — for table columns. */
export function num(n: number | null | undefined): string {
  return NUM.format(Math.round(((n ?? 0) + Number.EPSILON) * 100) / 100);
}

/**
 * SQLite stores local time as "YYYY-MM-DD HH:MM:SS", which Safari refuses to
 * parse. Build the Date by hand so every browser agrees.
 */
export function parseSqlDate(value: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(value);
  if (!m) return new Date(value);
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
}

const pad = (n: number) => String(n).padStart(2, "0");

/** "15/08/2026 14:05" */
export function dateTime(value: string): string {
  const d = parseSqlDate(value);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "15/08/2026" — accepts a full timestamp or a bare YYYY-MM-DD. */
export function dateOnly(value: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : value;
}

/** "14:05" */
export function timeOnly(value: string): string {
  const d = parseSqlDate(value);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Local YYYY-MM-DD for <input type="date"> defaults. */
export function todayISO(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const MOVEMENT_LABEL: Record<string, string> = {
  in: "ຮັບເຂົ້າ",
  out: "ຈ່າຍອອກ",
  adjust: "ປັບປຸງ",
  sale: "ຂາຍ",
  return: "ຮັບຄືນ",
};

export const PAYMENT_LABEL: Record<string, string> = {
  cash: "ເງິນສົດ",
  transfer: "ໂອນເງິນ",
  qr: "ສະແກນ QR",
};
