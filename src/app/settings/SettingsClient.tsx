"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Badge, Button, Card, EmptyState, Field, Modal, Toast, inputClass, type ToastState } from "@/components/ui";
import { ImageUpload } from "@/components/ImageUpload";
import { del, patch, post } from "@/lib/client";
import { CURRENCIES, CURRENCY_CODES, formatMoney } from "@/lib/currency";
import type { PaymentQr } from "@/lib/paymentQr";
import type { ShopWithStatus } from "@/lib/shops";

type QrForm = { label: string; image: string | null; note: string; active: boolean };
const EMPTY_QR: QrForm = { label: "", image: null, note: "", active: true };

export function SettingsClient({
  shop,
  qrCodes,
}: {
  shop: ShopWithStatus;
  qrCodes: PaymentQr[];
}) {
  const router = useRouter();
  const [toast, setToast] = useState<ToastState>(null);
  const [busy, setBusy] = useState(false);

  const [currency, setCurrency] = useState(shop.currency);
  const [shopForm, setShopForm] = useState({
    name: shop.name,
    address: shop.address ?? "",
    phone: shop.phone ?? "",
    tax_id: shop.tax_id ?? "",
  });

  const [qrOpen, setQrOpen] = useState(false);
  const [editingQr, setEditingQr] = useState<PaymentQr | null>(null);
  const [qrForm, setQrForm] = useState<QrForm>(EMPTY_QR);

  async function run(job: () => Promise<unknown>, okMessage: string) {
    setBusy(true);
    try {
      await job();
      setToast({ message: okMessage, tone: "ok" });
      router.refresh();
      return true;
    } catch (err) {
      setToast({ message: (err as Error).message, tone: "error" });
      return false;
    } finally {
      setBusy(false);
    }
  }

  const saveShop = (e: React.FormEvent) => {
    e.preventDefault();
    void run(() => patch("/api/settings", { ...shopForm, currency }), "ບັນທຶກການຕັ້ງຄ່າແລ້ວ");
  };

  function openQrCreate() {
    setEditingQr(null);
    setQrForm(EMPTY_QR);
    setQrOpen(true);
  }

  function openQrEdit(qr: PaymentQr) {
    setEditingQr(qr);
    setQrForm({ label: qr.label, image: qr.image, note: qr.note ?? "", active: qr.active === 1 });
    setQrOpen(true);
  }

  async function saveQr(e: React.FormEvent) {
    e.preventDefault();
    if (!qrForm.image) return setToast({ message: "ກະລຸນາອັບໂຫຼດຮູບ QR", tone: "error" });

    const ok = await run(
      () =>
        editingQr
          ? patch(`/api/payment-qr/${editingQr.id}`, qrForm)
          : post("/api/payment-qr", qrForm),
      editingQr ? "ບັນທຶກການແກ້ໄຂແລ້ວ" : "ເພີ່ມ QR ໃໝ່ແລ້ວ",
    );
    if (ok) setQrOpen(false);
  }

  const removeQr = (qr: PaymentQr) => {
    if (!confirm(`ຕ້ອງການລຶບ "${qr.label}" ບໍ່?`)) return;
    void run(() => del(`/api/payment-qr/${qr.id}`), "ລຶບ QR ແລ້ວ");
  };

  const toggleQr = (qr: PaymentQr) =>
    run(
      () => patch(`/api/payment-qr/${qr.id}`, { active: qr.active !== 1 }),
      qr.active === 1 ? `ປິດ ${qr.label} ແລ້ວ` : `ເປີດ ${qr.label} ແລ້ວ`,
    );

  /** Swap a code with its neighbour and persist the whole order. */
  const move = (index: number, delta: number) => {
    const next = [...qrCodes];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    void run(() => post("/api/payment-qr", { order: next.map((q) => q.id) }), "ຈັດລຳດັບໃໝ່ແລ້ວ");
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">ຕັ້ງຄ່າຮ້ານ</h1>
        <p className="text-sm text-slate-500">
          {shop.name} · <span className="font-mono">{shop.code}</span>
        </p>
      </div>

      {/* ------------------------------ currency ------------------------------ */}
      <form onSubmit={saveShop}>
        <Card title="ສະກຸນເງິນ ແລະ ຂໍ້ມູນຮ້ານ">
          <div className="space-y-4">
            <Field
              label="ສະກຸນເງິນທີ່ສະແດງ"
              hint="ປ່ຽນສະເພາະຮູບແບບການສະແດງລາຄາ, ໃບບິນ ແລະ ລາຍງານ — ບໍ່ມີການແປງຄ່າເງິນ ແລະ ຕົວເລກລາຄາບໍ່ປ່ຽນ"
            >
              <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
                {CURRENCY_CODES.map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setCurrency(code)}
                    className={`rounded-xl border-2 px-3 py-2.5 text-left transition ${
                      currency === code
                        ? "border-brand-500 bg-brand-50"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div className="text-base font-bold text-slate-900">
                      {CURRENCIES[code].symbol} {code}
                    </div>
                    <div className="text-xs text-slate-500">{CURRENCIES[code].label}</div>
                    <div className="tnum mt-1 text-xs text-slate-400">
                      {formatMoney(code, 15000)}
                    </div>
                  </button>
                ))}
              </div>
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="ຊື່ຮ້ານ" hint="ພິມຢູ່ຫົວໃບບິນ">
                <input
                  value={shopForm.name}
                  onChange={(e) => setShopForm((f) => ({ ...f, name: e.target.value }))}
                  className={inputClass}
                />
              </Field>
              <Field label="ເບີໂທ">
                <input
                  value={shopForm.phone}
                  onChange={(e) => setShopForm((f) => ({ ...f, phone: e.target.value }))}
                  className={inputClass}
                />
              </Field>
              <Field label="ທີ່ຢູ່">
                <input
                  value={shopForm.address}
                  onChange={(e) => setShopForm((f) => ({ ...f, address: e.target.value }))}
                  className={inputClass}
                />
              </Field>
              <Field label="ເລກປະຈຳຕົວຜູ້ເສຍພາສີ">
                <input
                  value={shopForm.tax_id}
                  onChange={(e) => setShopForm((f) => ({ ...f, tax_id: e.target.value }))}
                  className={inputClass}
                />
              </Field>
            </div>

            <div className="flex justify-end border-t border-slate-200 pt-4">
              <Button type="submit" disabled={busy}>
                {busy ? "ກຳລັງບັນທຶກ..." : "ບັນທຶກ"}
              </Button>
            </div>
          </div>
        </Card>
      </form>

      {/* ------------------------------- QR CRUD ------------------------------ */}
      <Card
        title="QR ຮັບເງິນ"
        action={<Button onClick={openQrCreate}>+ ເພີ່ມ QR</Button>}
        bodyClass="p-4"
      >
        <p className="mb-4 text-sm text-slate-500">
          ອັບໂຫຼດຮູບ QR ຂອງທະນາຄານ ຫຼື ກະເປົາເງິນ (BCEL One, LDB, JDB…).
          ຕອນຮັບເງິນ ພະນັກງານຈະເລືອກອັນໃດອັນໜຶ່ງໃຫ້ລູກຄ້າສະແກນ.
        </p>

        {qrCodes.length === 0 ? (
          <EmptyState>ຍັງບໍ່ມີ QR — ກົດ “ເພີ່ມ QR” ເພື່ອອັບໂຫຼດ</EmptyState>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {qrCodes.map((qr, index) => (
              <li
                key={qr.id}
                className="flex gap-3 rounded-xl border border-slate-200 bg-white p-3"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/uploads/${qr.image}`}
                  alt={qr.label}
                  className="h-24 w-24 shrink-0 rounded-lg border border-slate-200 bg-white object-contain"
                />
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <span className="truncate font-semibold text-slate-900">{qr.label}</span>
                    {qr.active === 1 ? (
                      <Badge tone="green">ເປີດ</Badge>
                    ) : (
                      <Badge tone="slate">ປິດ</Badge>
                    )}
                  </div>
                  {qr.note && <p className="truncate text-xs text-slate-500">{qr.note}</p>}

                  <div className="mt-auto flex flex-wrap gap-1 pt-2">
                    <Button
                      variant="ghost"
                      className="px-2 text-xs"
                      disabled={busy || index === 0}
                      onClick={() => move(index, -1)}
                      aria-label="ຍ້າຍຂຶ້ນ"
                    >
                      ↑
                    </Button>
                    <Button
                      variant="ghost"
                      className="px-2 text-xs"
                      disabled={busy || index === qrCodes.length - 1}
                      onClick={() => move(index, 1)}
                      aria-label="ຍ້າຍລົງ"
                    >
                      ↓
                    </Button>
                    <Button variant="ghost" className="px-2 text-xs" onClick={() => openQrEdit(qr)}>
                      ແກ້ໄຂ
                    </Button>
                    <Button
                      variant="secondary"
                      className="px-2 text-xs"
                      disabled={busy}
                      onClick={() => toggleQr(qr)}
                    >
                      {qr.active === 1 ? "ປິດ" : "ເປີດ"}
                    </Button>
                    <Button
                      variant="danger"
                      className="px-2 text-xs"
                      onClick={() => removeQr(qr)}
                    >
                      ລຶບ
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Modal
        open={qrOpen}
        title={editingQr ? `ແກ້ໄຂ QR: ${editingQr.label}` : "ເພີ່ມ QR ຮັບເງິນ"}
        onClose={() => setQrOpen(false)}
      >
        <form onSubmit={saveQr} className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <ImageUpload
              value={qrForm.image}
              name={qrForm.label || "QR"}
              onChange={(image) => setQrForm((f) => ({ ...f, image }))}
              onError={(message) => setToast({ message, tone: "error" })}
            />
          </div>

          <Field label="ຊື່ *" hint="ຊື່ທີ່ພະນັກງານຈະເຫັນຕອນເລືອກ">
            <input
              required
              value={qrForm.label}
              onChange={(e) => setQrForm((f) => ({ ...f, label: e.target.value }))}
              className={inputClass}
              placeholder="BCEL One"
            />
          </Field>

          <Field label="ໝາຍເຫດ" hint="ເຊັ່ນ ຊື່ບັນຊີ ຫຼື ເລກບັນຊີ">
            <input
              value={qrForm.note}
              onChange={(e) => setQrForm((f) => ({ ...f, note: e.target.value }))}
              className={inputClass}
              placeholder="ບັນຊີ: ນາງ ສົມໃຈ · 010-1234-5678"
            />
          </Field>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={qrForm.active}
              onChange={(e) => setQrForm((f) => ({ ...f, active: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-300"
            />
            ໃຫ້ພະນັກງານເລືອກ QR ນີ້ໄດ້
          </label>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button type="button" variant="secondary" onClick={() => setQrOpen(false)}>
              ຍົກເລີກ
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "ກຳລັງບັນທຶກ..." : "ບັນທຶກ"}
            </Button>
          </div>
        </form>
      </Modal>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
