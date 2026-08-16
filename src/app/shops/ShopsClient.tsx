"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge, Button, Card, EmptyState, Field, Modal, Toast, inputClass, type ToastState } from "@/components/ui";
import { api, patch, post } from "@/lib/client";
import { dateOnly, todayISO } from "@/lib/format";
import { CURRENCIES, CURRENCY_CODES, formatMoney } from "@/lib/currency";
import type { ShopStats, ShopStatus, ShopWithStatus } from "@/lib/shops";

type Row = ShopWithStatus & { stats: ShopStats };

const STATUS: Record<ShopStatus, { label: string; tone: "green" | "amber" | "red" | "slate" }> = {
  active: { label: "ໃຊ້ງານປົກກະຕິ", tone: "green" },
  expiring: { label: "ໃກ້ໝົດອາຍຸ", tone: "amber" },
  expired: { label: "ໝົດອາຍຸ", tone: "red" },
  disabled: { label: "ປິດການໃຊ້ງານ", tone: "slate" },
};

const DURATIONS = [
  { days: 30, label: "1 ເດືອນ" },
  { days: 90, label: "3 ເດືອນ" },
  { days: 180, label: "6 ເດືອນ" },
  { days: 365, label: "1 ປີ" },
];

type CreateForm = {
  code: string;
  name: string;
  address: string;
  phone: string;
  tax_id: string;
  note: string;
  currency: string;
  durationDays: number;
  seedDemo: boolean;
  adminUsername: string;
  adminName: string;
  adminPassword: string;
};

const EMPTY_CREATE: CreateForm = {
  code: "",
  name: "",
  address: "",
  phone: "",
  tax_id: "",
  note: "",
  currency: "LAK",
  durationDays: 30,
  seedDemo: true,
  adminUsername: "",
  adminName: "",
  adminPassword: "",
};

export function ShopsClient({ shops }: { shops: Row[] }) {
  const router = useRouter();
  const [toast, setToast] = useState<ToastState>(null);
  const [busy, setBusy] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<CreateForm>(EMPTY_CREATE);

  const [editing, setEditing] = useState<Row | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    address: "",
    phone: "",
    tax_id: "",
    note: "",
    currency: "LAK",
    expires_at: "",
  });

  const [deleting, setDeleting] = useState<Row | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState("");

  const totals = useMemo(
    () => ({
      active: shops.filter((s) => s.status === "active" || s.status === "expiring").length,
      expired: shops.filter((s) => s.status === "expired").length,
      disabled: shops.filter((s) => s.status === "disabled").length,
      // Shops can use different currencies, so totals are kept per currency
      // rather than added into one meaningless number.
      revenueByCurrency: shops.reduce<Record<string, number>>((acc, s) => {
        acc[s.currency] = (acc[s.currency] ?? 0) + s.stats.revenue;
        return acc;
      }, {}),
    }),
    [shops],
  );

  const set = <K extends keyof CreateForm>(key: K, value: CreateForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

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

  async function createShop(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(
      () =>
        post("/api/shops", {
          code: form.code,
          name: form.name,
          address: form.address,
          phone: form.phone,
          tax_id: form.tax_id,
          note: form.note,
          currency: form.currency,
          durationDays: form.durationDays,
          seedDemo: form.seedDemo,
          admin: {
            username: form.adminUsername,
            password: form.adminPassword,
            name: form.adminName,
          },
        }),
      `ສ້າງຮ້ານ ${form.name} ແລ້ວ`,
    );
    if (ok) {
      setCreateOpen(false);
      setForm(EMPTY_CREATE);
    }
  }

  function openEdit(shop: Row) {
    setEditing(shop);
    setEditForm({
      name: shop.name,
      address: shop.address ?? "",
      phone: shop.phone ?? "",
      tax_id: shop.tax_id ?? "",
      note: shop.note ?? "",
      currency: shop.currency,
      expires_at: shop.expires_at.slice(0, 10),
    });
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const ok = await run(
      () => patch(`/api/shops/${editing.id}`, editForm),
      "ບັນທຶກການແກ້ໄຂແລ້ວ",
    );
    if (ok) setEditing(null);
  }

  const extend = (shop: Row, days: number) =>
    run(
      () => patch(`/api/shops/${shop.id}`, { extendDays: days }),
      `ຕໍ່ອາຍຸ ${shop.name} ອີກ ${days} ມື້ແລ້ວ`,
    );

  const toggle = (shop: Row) =>
    run(
      () => patch(`/api/shops/${shop.id}`, { active: shop.active !== 1 }),
      shop.active === 1 ? `ປິດການໃຊ້ງານ ${shop.name} ແລ້ວ` : `ເປີດການໃຊ້ງານ ${shop.name} ແລ້ວ`,
    );

  async function confirmDelete() {
    if (!deleting) return;
    const ok = await run(
      () =>
        api(`/api/shops/${deleting.id}?confirm=${encodeURIComponent(deleteConfirm)}`, {
          method: "DELETE",
        }),
      `ລຶບຮ້ານ ${deleting.name} ແລ້ວ`,
    );
    if (ok) {
      setDeleting(null);
      setDeleteConfirm("");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">ຈັດການຮ້ານຄ້າ</h1>
          <p className="text-sm text-slate-500">
            ທັງໝົດ {shops.length} ຮ້ານ · ໃຊ້ງານ {totals.active} · ໝົດອາຍຸ {totals.expired} ·
            ປິດ {totals.disabled}
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>+ ເພີ່ມຮ້ານໃໝ່</Button>
      </div>

      <Card bodyClass="p-0">
        {shops.length === 0 ? (
          <EmptyState>ຍັງບໍ່ມີຮ້ານ — ກົດ “ເພີ່ມຮ້ານໃໝ່” ເພື່ອເລີ່ມຕົ້ນ</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">ຮ້ານ</th>
                  <th className="px-4 py-3 font-semibold">ສະຖານະ</th>
                  <th className="px-4 py-3 font-semibold">ໝົດອາຍຸ</th>
                  <th className="px-4 py-3 text-right font-semibold">ຜູ້ໃຊ້</th>
                  <th className="px-4 py-3 text-right font-semibold">ສິນຄ້າ</th>
                  <th className="px-4 py-3 text-right font-semibold">ບິນ</th>
                  <th className="px-4 py-3 text-right font-semibold">ຍອດຂາຍລວມ</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {shops.map((shop) => (
                  <tr key={shop.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{shop.name}</div>
                      <div className="font-mono text-xs text-slate-400">{shop.code}</div>
                      {shop.phone && <div className="text-xs text-slate-500">{shop.phone}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={STATUS[shop.status].tone}>{STATUS[shop.status].label}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="tnum text-slate-700">{dateOnly(shop.expires_at)}</div>
                      <div
                        className={`tnum text-xs ${
                          shop.daysLeft < 0
                            ? "text-red-600"
                            : shop.daysLeft <= 7
                              ? "text-amber-600"
                              : "text-slate-500"
                        }`}
                      >
                        {shop.daysLeft < 0
                          ? `ເກີນມາ ${Math.abs(shop.daysLeft)} ມື້`
                          : `ເຫຼືອ ${shop.daysLeft} ມື້`}
                      </div>
                    </td>
                    <td className="tnum px-4 py-3 text-right text-slate-600">{shop.stats.users}</td>
                    <td className="tnum px-4 py-3 text-right text-slate-600">
                      {shop.stats.products}
                    </td>
                    <td className="tnum px-4 py-3 text-right text-slate-600">{shop.stats.sales}</td>
                    <td className="tnum px-4 py-3 text-right font-semibold text-slate-900">
                      {formatMoney(shop.currency, shop.stats.revenue)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-1">
                        <Button variant="ghost" disabled={busy} onClick={() => extend(shop, 30)}>
                          +30 ມື້
                        </Button>
                        <Button variant="ghost" disabled={busy} onClick={() => openEdit(shop)}>
                          ແກ້ໄຂ
                        </Button>
                        <Button
                          variant={shop.active === 1 ? "danger" : "secondary"}
                          disabled={busy}
                          onClick={() => toggle(shop)}
                        >
                          {shop.active === 1 ? "ປິດ" : "ເປີດ"}
                        </Button>
                        <Button variant="danger" disabled={busy} onClick={() => setDeleting(shop)}>
                          ລຶບ
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {shops.length > 0 && (
        <p className="text-right text-sm text-slate-500">
          ຍອດຂາຍລວມ:{" "}
          {Object.entries(totals.revenueByCurrency).map(([code, sum], i) => (
            <span key={code}>
              {i > 0 && " · "}
              <span className="font-semibold text-slate-800">{formatMoney(code, sum)}</span>
            </span>
          ))}
        </p>
      )}

      {/* ------------------------------ create ------------------------------ */}
      <Modal open={createOpen} wide title="ເພີ່ມຮ້ານໃໝ່" onClose={() => setCreateOpen(false)}>
        <form onSubmit={createShop} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="ລະຫັດຮ້ານ *" hint="A-Z, 0-9, - ເທົ່ານັ້ນ · ໃຊ້ເປັນຊື່ໂຟນເດີຂໍ້ມູນ ປ່ຽນພາຍຫຼັງບໍ່ໄດ້">
              <input
                required
                value={form.code}
                onChange={(e) => set("code", e.target.value.toUpperCase())}
                className={`${inputClass} font-mono`}
                placeholder="SHOP-002"
              />
            </Field>
            <Field label="ຊື່ຮ້ານ *" hint="ຈະປາກົດຢູ່ຫົວໃບບິນ">
              <input
                required
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                className={inputClass}
                placeholder="ຮ້ານ ສົມສະຫວາດ"
              />
            </Field>
            <Field label="ເບີໂທ">
              <input
                value={form.phone}
                onChange={(e) => set("phone", e.target.value)}
                className={inputClass}
                placeholder="020 5555 1234"
              />
            </Field>
            <Field label="ເລກປະຈຳຕົວຜູ້ເສຍພາສີ">
              <input
                value={form.tax_id}
                onChange={(e) => set("tax_id", e.target.value)}
                className={inputClass}
              />
            </Field>
          </div>

          <Field label="ທີ່ຢູ່">
            <input
              value={form.address}
              onChange={(e) => set("address", e.target.value)}
              className={inputClass}
              placeholder="ບ້ານ..., ເມືອງ..., ແຂວງ..."
            />
          </Field>

          <Field label="ສະກຸນເງິນ *" hint="ໃຊ້ສະແດງລາຄາ, ໃບບິນ ແລະ ລາຍງານ — ບໍ່ມີການແປງຄ່າເງິນ">
            <div className="flex flex-wrap gap-2">
              {CURRENCY_CODES.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => set("currency", code)}
                  className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
                    form.currency === code
                      ? "border-brand-500 bg-brand-50 text-brand-700"
                      : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {CURRENCIES[code].symbol} {code}
                </button>
              ))}
            </div>
          </Field>

          <Field label="ໄລຍະເວລາໃຊ້ງານ *" hint={`ຈະໝົດອາຍຸວັນທີ ${addDays(form.durationDays)}`}>
            <div className="flex flex-wrap gap-2">
              {DURATIONS.map((d) => (
                <button
                  key={d.days}
                  type="button"
                  onClick={() => set("durationDays", d.days)}
                  className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
                    form.durationDays === d.days
                      ? "border-brand-500 bg-brand-50 text-brand-700"
                      : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {d.label}
                </button>
              ))}
              <input
                type="number"
                min="1"
                value={form.durationDays}
                onChange={(e) => set("durationDays", Number(e.target.value) || 1)}
                className={`${inputClass} tnum w-28`}
              />
              <span className="self-center text-sm text-slate-500">ມື້</span>
            </div>
          </Field>

          <fieldset className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <legend className="px-1 text-sm font-medium text-slate-700">
              ບັນຊີຜູ້ດູແລຮ້ານ (ບັນຊີທຳອິດ)
            </legend>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="ຊື່ຜູ້ໃຊ້ *" hint="ຕ້ອງບໍ່ຊ້ຳກັບຮ້ານອື່ນ">
                <input
                  required
                  value={form.adminUsername}
                  onChange={(e) => set("adminUsername", e.target.value)}
                  className={inputClass}
                  autoComplete="off"
                  placeholder="shop2_admin"
                />
              </Field>
              <Field label="ຊື່-ນາມສະກຸນ">
                <input
                  value={form.adminName}
                  onChange={(e) => set("adminName", e.target.value)}
                  className={inputClass}
                  placeholder="ທ້າວ ສົມສະຫວາດ"
                />
              </Field>
              <Field label="ລະຫັດຜ່ານ *" hint="ຢ່າງໜ້ອຍ 6 ຕົວ">
                <input
                  required
                  type="password"
                  value={form.adminPassword}
                  onChange={(e) => set("adminPassword", e.target.value)}
                  className={inputClass}
                  autoComplete="new-password"
                />
              </Field>
            </div>
          </fieldset>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.seedDemo}
              onChange={(e) => set("seedDemo", e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            ໃສ່ສິນຄ້າຕົວຢ່າງ 12 ລາຍການໃຫ້ຮ້ານໃໝ່
          </label>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              ຍົກເລີກ
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "ກຳລັງສ້າງ..." : "ສ້າງຮ້ານ"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ------------------------------- edit ------------------------------- */}
      <Modal
        open={!!editing}
        title={editing ? `ແກ້ໄຂ: ${editing.name}` : ""}
        onClose={() => setEditing(null)}
      >
        <form onSubmit={saveEdit} className="space-y-4">
          <Field label="ຊື່ຮ້ານ">
            <input
              value={editForm.name}
              onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
              className={inputClass}
            />
          </Field>
          <Field label="ທີ່ຢູ່">
            <input
              value={editForm.address}
              onChange={(e) => setEditForm((f) => ({ ...f, address: e.target.value }))}
              className={inputClass}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="ເບີໂທ">
              <input
                value={editForm.phone}
                onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))}
                className={inputClass}
              />
            </Field>
            <Field label="ເລກຜູ້ເສຍພາສີ">
              <input
                value={editForm.tax_id}
                onChange={(e) => setEditForm((f) => ({ ...f, tax_id: e.target.value }))}
                className={inputClass}
              />
            </Field>
          </div>
          <Field label="ສະກຸນເງິນ">
            <div className="flex flex-wrap gap-2">
              {CURRENCY_CODES.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setEditForm((f) => ({ ...f, currency: code }))}
                  className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
                    editForm.currency === code
                      ? "border-brand-500 bg-brand-50 text-brand-700"
                      : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {CURRENCIES[code].symbol} {code}
                </button>
              ))}
            </div>
          </Field>

          <Field label="ວັນໝົດອາຍຸ" hint="ຫຼືໃຊ້ປຸ່ມ +30 ມື້ ຢູ່ໜ້າລາຍການ">
            <input
              type="date"
              value={editForm.expires_at}
              onChange={(e) => setEditForm((f) => ({ ...f, expires_at: e.target.value }))}
              className={inputClass}
            />
          </Field>
          <Field label="ໝາຍເຫດ">
            <textarea
              rows={2}
              value={editForm.note}
              onChange={(e) => setEditForm((f) => ({ ...f, note: e.target.value }))}
              className={inputClass}
            />
          </Field>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
              ຍົກເລີກ
            </Button>
            <Button type="submit" disabled={busy}>
              ບັນທຶກ
            </Button>
          </div>
        </form>
      </Modal>

      {/* ------------------------------ delete ------------------------------ */}
      <Modal
        open={!!deleting}
        title="ລຶບຮ້ານຖາວອນ"
        onClose={() => {
          setDeleting(null);
          setDeleteConfirm("");
        }}
      >
        {deleting && (
          <div className="space-y-4">
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              ຈະລຶບ <strong>ສິນຄ້າ, ສະຕັອກ, ໃບບິນ, ຮູບພາບ ແລະ ຜູ້ໃຊ້ທັງໝົດ</strong> ຂອງ{" "}
              {deleting.name} ຖາວອນ — ກູ້ຄືນບໍ່ໄດ້
            </p>
            <ul className="space-y-1 text-sm text-slate-600">
              <li>· ຜູ້ໃຊ້ {deleting.stats.users} ບັນຊີ</li>
              <li>· ສິນຄ້າ {deleting.stats.products} ລາຍການ</li>
              <li>· ໃບບິນ {deleting.stats.sales} ບິນ</li>
            </ul>
            <Field label={`ພິມ "${deleting.code}" ເພື່ອຢືນຢັນ`}>
              <input
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                className={`${inputClass} font-mono`}
                autoComplete="off"
              />
            </Field>
            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <Button
                variant="secondary"
                onClick={() => {
                  setDeleting(null);
                  setDeleteConfirm("");
                }}
              >
                ຍົກເລີກ
              </Button>
              <Button
                variant="danger"
                disabled={busy || deleteConfirm !== deleting.code}
                onClick={confirmDelete}
              >
                ລຶບຖາວອນ
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

function addDays(days: number): string {
  return dateOnly(todayISO(days));
}
