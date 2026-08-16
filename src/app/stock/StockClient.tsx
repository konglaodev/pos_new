"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge, Button, Card, EmptyState, Field, Modal, Toast, inputClass, type ToastState } from "@/components/ui";
import { post } from "@/lib/client";
import { MOVEMENT_LABEL, dateTime, num } from "@/lib/format";
import { useMoney } from "@/components/CurrencyProvider";
import type { MovementType, Product, StockMovement } from "@/lib/types";
import { ProductImage } from "@/components/ProductImage";

const TYPE_OPTIONS: Array<{ value: MovementType; label: string; hint: string }> = [
  { value: "in", label: "ຮັບເຂົ້າ", hint: "ເພີ່ມສິນຄ້າເຂົ້າສາງ (ຮັບຈາກຜູ້ສະໜອງ)" },
  { value: "out", label: "ຈ່າຍອອກ", hint: "ຫຼຸດສິນຄ້າອອກ (ເສຍຫາຍ, ໃຊ້ພາຍໃນ)" },
  { value: "adjust", label: "ປັບປຸງ", hint: "ກຳນົດຈຳນວນຄົງເຫຼືອຕາມການນັບຈິງ" },
  { value: "return", label: "ຮັບຄືນ", hint: "ລູກຄ້າສົ່ງສິນຄ້າຄືນ" },
];

const TONE: Record<string, "green" | "red" | "amber" | "blue" | "slate"> = {
  in: "green",
  return: "green",
  out: "red",
  sale: "blue",
  adjust: "amber",
};

export function StockClient({
  products,
  movements,
  lowStock,
  canEdit,
  showMoney,
}: {
  products: Product[];
  movements: StockMovement[];
  lowStock: Product[];
  canEdit: boolean;
  /** Inventory value is derived from cost prices — hidden from sellers. */
  showMoney: boolean;
}) {
  const router = useRouter();
  const { money } = useMoney();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);
  const [form, setForm] = useState({
    product_id: "",
    type: "in" as MovementType,
    qty: "",
    note: "",
  });

  const selected = products.find((p) => String(p.id) === form.product_id);
  const typeInfo = TYPE_OPTIONS.find((t) => t.value === form.type)!;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q),
    );
  }, [products, query]);

  const totals = useMemo(
    () => ({
      units: products.reduce((s, p) => s + p.stock, 0),
      value: products.reduce((s, p) => s + p.stock * p.cost_price, 0),
    }),
    [products],
  );

  function openFor(product?: Product, type: MovementType = "in") {
    setForm({ product_id: product ? String(product.id) : "", type, qty: "", note: "" });
    setOpen(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await post("/api/stock", {
        product_id: Number(form.product_id),
        type: form.type,
        qty: Number(form.qty),
        note: form.note,
      });
      setToast({ message: "ບັນທຶກການເຄື່ອນໄຫວສະຕັອກແລ້ວ", tone: "ok" });
      setOpen(false);
      router.refresh();
    } catch (err) {
      setToast({ message: (err as Error).message, tone: "error" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {canEdit ? "ຈັດການສະຕັອກ" : "ຈຳນວນສະຕັອກ"}
          </h1>
          <p className="text-sm text-slate-500">
            ລວມ {num(totals.units)} ຫົວໜ່ວຍ
            {showMoney && ` · ມູນຄ່າ ${money(totals.value)}`}
          </p>
        </div>
        {canEdit && <Button onClick={() => openFor()}>+ ບັນທຶກສະຕັອກ</Button>}
      </div>

      {lowStock.length > 0 && (
        <Card
          className="border-amber-300 bg-amber-50"
          title={
            <h2 className="font-semibold text-amber-900">
              ⚠️ ສິນຄ້າໃກ້ໝົດ ({lowStock.length} ລາຍການ)
            </h2>
          }
        >
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {lowStock.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-2 rounded-lg border border-amber-200 bg-white px-3 py-2"
              >
                <ProductImage src={p.image} name={p.name} className="h-10 w-10 shrink-0 text-xs" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-slate-900">{p.name}</div>
                  <div className="tnum text-xs text-slate-500">
                    ເຫຼືອ {num(p.stock)} {p.unit} · ຈຸດເຕືອນ {num(p.reorder_level)}
                  </div>
                </div>
                {canEdit && (
                  <Button variant="secondary" onClick={() => openFor(p, "in")}>
                    ຮັບເຂົ້າ
                  </Button>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid gap-4 xl:grid-cols-5">
        <Card
          className="xl:col-span-3"
          bodyClass="p-0"
          title="ຈຳນວນຄົງເຫຼືອ"
          action={
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ຄົ້ນຫາສິນຄ້າ..."
              className={`${inputClass} max-w-[220px]`}
            />
          }
        >
          {filtered.length === 0 ? (
            <EmptyState>ບໍ່ພົບສິນຄ້າ</EmptyState>
          ) : (
            <div className="max-h-[560px] overflow-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead className="sticky top-0 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">ສິນຄ້າ</th>
                    <th className="px-4 py-3 text-right font-semibold">ຄົງເຫຼືອ</th>
                    <th className="px-4 py-3 text-right font-semibold">ຈຸດເຕືອນ</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((p) => {
                    const low = p.reorder_level > 0 && p.stock <= p.reorder_level;
                    return (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2">
                          <div className="flex items-center gap-2.5">
                            <ProductImage
                              src={p.image}
                              name={p.name}
                              className="h-10 w-10 shrink-0 text-xs"
                            />
                            <div className="min-w-0">
                              <div className="font-medium text-slate-900">{p.name}</div>
                              <div className="font-mono text-xs text-slate-400">{p.sku}</div>
                            </div>
                          </div>
                        </td>
                        <td className="tnum px-4 py-2.5 text-right">
                          <span
                            className={
                              low ? "font-bold text-red-600" : "font-semibold text-slate-800"
                            }
                          >
                            {num(p.stock)}
                          </span>
                          <span className="ml-1 text-xs text-slate-400">{p.unit}</span>
                        </td>
                        <td className="tnum px-4 py-2.5 text-right text-slate-500">
                          {p.reorder_level > 0 ? num(p.reorder_level) : "—"}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {canEdit && (
                            <Button variant="ghost" onClick={() => openFor(p)}>
                              ປັບ
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card className="xl:col-span-2" bodyClass="p-0" title="ປະຫວັດການເຄື່ອນໄຫວ">
          {movements.length === 0 ? (
            <EmptyState>ຍັງບໍ່ມີການເຄື່ອນໄຫວ</EmptyState>
          ) : (
            <ul className="max-h-[560px] divide-y divide-slate-100 overflow-auto">
              {movements.map((m) => (
                <li key={m.id} className="flex items-start justify-between gap-3 px-4 py-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge tone={TONE[m.type] ?? "slate"}>{MOVEMENT_LABEL[m.type]}</Badge>
                      <span className="truncate text-sm font-medium text-slate-800">{m.name}</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {dateTime(m.created_at)}
                      {m.note ? ` · ${m.note}` : ""}
                    </div>
                  </div>
                  <span
                    className={`tnum shrink-0 text-sm font-bold ${
                      m.qty >= 0 ? "text-emerald-600" : "text-red-600"
                    }`}
                  >
                    {m.qty > 0 ? "+" : ""}
                    {num(m.qty)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Modal open={open && canEdit} title="ບັນທຶກການເຄື່ອນໄຫວສະຕັອກ" onClose={() => setOpen(false)}>
        <form onSubmit={submit} className="space-y-4">
          <Field label="ສິນຄ້າ *">
            <select
              required
              value={form.product_id}
              onChange={(e) => setForm((f) => ({ ...f, product_id: e.target.value }))}
              className={inputClass}
            >
              <option value="">— ເລືອກສິນຄ້າ —</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({num(p.stock)} {p.unit})
                </option>
              ))}
            </select>
          </Field>

          <Field label="ປະເພດ *" hint={typeInfo.hint}>
            <div className="grid grid-cols-2 gap-2">
              {TYPE_OPTIONS.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, type: t.value }))}
                  className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
                    form.type === t.value
                      ? "border-brand-500 bg-brand-50 text-brand-700"
                      : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </Field>

          <Field
            label={form.type === "adjust" ? "ຈຳນວນທີ່ນັບໄດ້ຈິງ *" : "ຈຳນວນ *"}
            hint={
              selected
                ? `ຄົງເຫຼືອປັດຈຸບັນ: ${num(selected.stock)} ${selected.unit}`
                : undefined
            }
          >
            <input
              required
              type="number"
              min="0"
              step="any"
              value={form.qty}
              onChange={(e) => setForm((f) => ({ ...f, qty: e.target.value }))}
              className={inputClass}
              placeholder="0"
            />
          </Field>

          <Field label="ໝາຍເຫດ">
            <input
              value={form.note}
              onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
              className={inputClass}
              placeholder="ເຊັ່ນ: ຮັບຈາກຜູ້ສະໜອງ ABC"
            />
          </Field>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              ຍົກເລີກ
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "ກຳລັງບັນທຶກ..." : "ບັນທຶກ"}
            </Button>
          </div>
        </form>
      </Modal>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
