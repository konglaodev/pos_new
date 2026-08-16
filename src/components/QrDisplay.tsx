"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect } from "react";
import { Button } from "./ui";
import type { PaymentQr } from "@/lib/paymentQr";

/** Just what the UI needs, so the tablet can reuse the same shapes. */
export type QrCode = Pick<PaymentQr, "id" | "label" | "image" | "note">;

/** Row of buttons for choosing which bank's QR to show. */
export function QrPicker({
  codes,
  selectedId,
  onSelect,
}: {
  codes: QrCode[];
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  if (codes.length <= 1) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {codes.map((qr) => (
        <button
          key={qr.id}
          type="button"
          onClick={() => onSelect(qr.id)}
          className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
            selectedId === qr.id
              ? "border-brand-500 bg-brand-50 text-brand-700"
              : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
          }`}
        >
          {qr.label}
        </button>
      ))}
    </div>
  );
}

/**
 * The QR itself, sized to be scannable from across a counter.
 * `resolveSrc` lets the tablet swap in a blob URL, since its images are
 * behind bearer auth and can't be loaded from a plain path.
 */
export function QrImage({
  qr,
  size = 220,
  resolveSrc,
}: {
  qr: QrCode;
  size?: number;
  resolveSrc?: (image: string) => string | null;
}) {
  const src = resolveSrc ? resolveSrc(qr.image) : `/api/uploads/${qr.image}`;

  return (
    <figure className="flex flex-col items-center gap-2">
      <div
        className="grid place-items-center rounded-xl border-2 border-slate-200 bg-white p-2"
        style={{ width: size, height: size }}
      >
        {src ? (
          <img
            src={src}
            alt={`QR ${qr.label}`}
            className="h-full w-full object-contain"
            draggable={false}
          />
        ) : (
          <span className="text-sm text-slate-400">ກຳລັງໂຫຼດ...</span>
        )}
      </div>
      <figcaption className="text-center">
        <div className="font-semibold text-slate-900">{qr.label}</div>
        {qr.note && <div className="text-xs text-slate-500">{qr.note}</div>}
      </figcaption>
    </figure>
  );
}

/**
 * Full-screen QR the seller can turn toward a customer at any time, without
 * going through a sale — for deposits, top-ups or paying on a later visit.
 */
export function QrFullScreen({
  codes,
  open,
  onClose,
  selectedId,
  onSelect,
  amountLabel,
  resolveSrc,
}: {
  codes: QrCode[];
  open: boolean;
  onClose: () => void;
  selectedId: number | null;
  onSelect: (id: number) => void;
  /** Optional amount to show above the code. */
  amountLabel?: string;
  resolveSrc?: (image: string) => string | null;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const selected = codes.find((q) => q.id === selectedId) ?? codes[0];

  return (
    <div className="no-print fixed inset-0 z-[70] flex flex-col items-center justify-center gap-6 bg-white p-6">
      {amountLabel && (
        <div className="text-center">
          <div className="text-base text-slate-500">ຍອດທີ່ຕ້ອງໂອນ</div>
          <div className="tnum text-4xl font-bold text-brand-700">{amountLabel}</div>
        </div>
      )}

      {selected ? (
        <QrImage qr={selected} size={340} resolveSrc={resolveSrc} />
      ) : (
        <p className="text-slate-500">ຍັງບໍ່ມີ QR — ເພີ່ມໄດ້ທີ່ໜ້າຕັ້ງຄ່າ</p>
      )}

      <QrPicker codes={codes} selectedId={selected?.id ?? null} onSelect={onSelect} />

      <p className="text-sm text-slate-500">ໃຫ້ລູກຄ້າສະແກນ QR ນີ້ເພື່ອຈ່າຍເງິນ</p>

      <Button variant="secondary" className="px-8" onClick={onClose}>
        ປິດ
      </Button>
    </div>
  );
}
