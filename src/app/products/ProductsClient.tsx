"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge, Button, Card, EmptyState, Field, Modal, Toast, inputClass, type ToastState } from "@/components/ui";
import { del, patch, post } from "@/lib/client";
import { num } from "@/lib/format";
import { useMoney } from "@/components/CurrencyProvider";
import type { Product } from "@/lib/types";
import { ImageUpload } from "@/components/ImageUpload";
import { ProductImage } from "@/components/ProductImage";
import { ImportProductsModal } from "@/components/ImportProductsModal";

type FormState = {
  sku: string;
  name: string;
  category: string;
  unit: string;
  cost_price: string;
  price: string;
  reorder_level: string;
  description: string;
  image: string | null;
  active: boolean;
  opening_stock: string;
};

const EMPTY_FORM: FormState = {
  sku: "",
  name: "",
  category: "",
  unit: "ອັນ",
  cost_price: "",
  price: "",
  reorder_level: "",
  description: "",
  image: null,
  active: true,
  opening_stock: "",
};

export function ProductsClient({
  products,
  categories,
  canEdit,
}: {
  products: Product[];
  categories: string[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const { money, num: amount } = useMoney();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [editing, setEditing] = useState<Product | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (category && p.category !== category) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.category ?? "").toLowerCase().includes(q)
      );
    });
  }, [products, query, category]);

  const stockValue = useMemo(
    () => products.reduce((sum, p) => sum + p.stock * p.cost_price, 0),
    [products],
  );

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setOpen(true);
  }

  function openEdit(p: Product) {
    setEditing(p);
    setForm({
      sku: p.sku,
      name: p.name,
      category: p.category ?? "",
      unit: p.unit,
      cost_price: String(p.cost_price),
      price: String(p.price),
      reorder_level: String(p.reorder_level),
      description: p.description ?? "",
      image: p.image,
      active: p.active === 1,
      opening_stock: "",
    });
    setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        sku: form.sku,
        name: form.name,
        category: form.category,
        unit: form.unit,
        cost_price: Number(form.cost_price) || 0,
        price: Number(form.price) || 0,
        reorder_level: Number(form.reorder_level) || 0,
        description: form.description,
        image: form.image,
        active: form.active,
      };

      if (editing) {
        await patch(`/api/products/${editing.id}`, payload);
        setToast({ message: "ບັນທຶກການແກ້ໄຂແລ້ວ", tone: "ok" });
      } else {
        const created = await post<Product>("/api/products", payload);
        const opening = Number(form.opening_stock) || 0;
        if (opening > 0) {
          await post("/api/stock", {
            product_id: created.id,
            type: "in",
            qty: opening,
            note: "ຍອດຍົກມາເລີ່ມຕົ້ນ",
          });
        }
        setToast({ message: "ເພີ່ມສິນຄ້າໃໝ່ແລ້ວ", tone: "ok" });
      }

      setOpen(false);
      router.refresh();
    } catch (err) {
      setToast({ message: (err as Error).message, tone: "error" });
    } finally {
      setSaving(false);
    }
  }

  async function remove(p: Product) {
    if (!confirm(`ຕ້ອງການລຶບ "${p.name}" ບໍ່?`)) return;
    try {
      await del(`/api/products/${p.id}`);
      setToast({ message: "ລຶບສິນຄ້າແລ້ວ", tone: "ok" });
      router.refresh();
    } catch (err) {
      setToast({ message: (err as Error).message, tone: "error" });
    }
  }

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">ຂໍ້ມູນສິນຄ້າ</h1>
          <p className="text-sm text-slate-500">
            ທັງໝົດ {products.length} ລາຍການ · ມູນຄ່າສະຕັອກ {money(stockValue)}
          </p>
        </div>
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setImportOpen(true)}>
              📥 ນຳເຂົ້າຈາກ Excel
            </Button>
            <Button onClick={openCreate}>+ ເພີ່ມສິນຄ້າ</Button>
          </div>
        )}
      </div>

      <Card bodyClass="p-3">
        <div className="flex flex-wrap gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ຄົ້ນຫາຕາມຊື່ ຫຼື ບາໂຄດ..."
            className={`${inputClass} sm:max-w-xs`}
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className={`${inputClass} sm:max-w-[200px]`}
          >
            <option value="">ທຸກໝວດ</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </Card>

      <Card bodyClass="p-0">
        {filtered.length === 0 ? (
          <EmptyState>ບໍ່ພົບສິນຄ້າ</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">ຮູບ</th>
                  <th className="px-4 py-3 font-semibold">ບາໂຄດ</th>
                  <th className="px-4 py-3 font-semibold">ຊື່ສິນຄ້າ</th>
                  <th className="px-4 py-3 font-semibold">ໝວດ</th>
                  <th className="px-4 py-3 text-right font-semibold">ຕົ້ນທຶນ</th>
                  <th className="px-4 py-3 text-right font-semibold">ລາຄາຂາຍ</th>
                  <th className="px-4 py-3 text-right font-semibold">ສະຕັອກ</th>
                  <th className="px-4 py-3 font-semibold">ສະຖານະ</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => {
                  const low = p.reorder_level > 0 && p.stock <= p.reorder_level;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-2 pl-4 pr-1">
                        <ProductImage src={p.image} name={p.name} className="h-11 w-11 text-sm" />
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">{p.sku}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{p.name}</div>
                        {p.description && (
                          <div className="text-xs text-slate-500">{p.description}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{p.category ?? "—"}</td>
                      <td className="tnum px-4 py-3 text-right text-slate-600">
                        {amount(p.cost_price)}
                      </td>
                      <td className="tnum px-4 py-3 text-right font-semibold text-slate-900">
                        {amount(p.price)}
                      </td>
                      <td className="tnum px-4 py-3 text-right">
                        <span className={low ? "font-bold text-red-600" : "text-slate-700"}>
                          {num(p.stock)}
                        </span>
                        <span className="ml-1 text-xs text-slate-400">{p.unit}</span>
                      </td>
                      <td className="px-4 py-3">
                        {p.active !== 1 ? (
                          <Badge tone="slate">ປິດການຂາຍ</Badge>
                        ) : low ? (
                          <Badge tone="red">ໃກ້ໝົດ</Badge>
                        ) : (
                          <Badge tone="green">ປົກກະຕິ</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {canEdit && (
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" onClick={() => openEdit(p)}>
                              ແກ້ໄຂ
                            </Button>
                            <Button variant="danger" onClick={() => remove(p)}>
                              ລຶບ
                            </Button>
                          </div>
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

      <Modal
        open={open}
        wide
        title={editing ? `ແກ້ໄຂ: ${editing.name}` : "ເພີ່ມສິນຄ້າໃໝ່"}
        onClose={() => setOpen(false)}
      >
        <form onSubmit={save} className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <ImageUpload
              value={form.image}
              name={form.name}
              onChange={(image) => set("image", image)}
              onError={(message) => setToast({ message, tone: "error" })}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="ລະຫັດ / ບາໂຄດ *" hint="ໃຊ້ເຄື່ອງສະແກນຍິງໃສ່ຊ່ອງນີ້ໄດ້">
              <input
                required
                value={form.sku}
                onChange={(e) => set("sku", e.target.value)}
                className={inputClass}
                placeholder="8851013101234"
              />
            </Field>
            <Field label="ຊື່ສິນຄ້າ *">
              <input
                required
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                className={inputClass}
                placeholder="ນ້ຳດື່ມ 600ml"
              />
            </Field>
            <Field label="ໝວດສິນຄ້າ">
              <input
                list="category-options"
                value={form.category}
                onChange={(e) => set("category", e.target.value)}
                className={inputClass}
                placeholder="ເຄື່ອງດື່ມ"
              />
              <datalist id="category-options">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </Field>
            <Field label="ຫົວໜ່ວຍ">
              <input
                value={form.unit}
                onChange={(e) => set("unit", e.target.value)}
                className={inputClass}
                placeholder="ອັນ / ຂວດ / ຖົງ"
              />
            </Field>
            <Field label="ລາຄາຕົ້ນທຶນ (₭)">
              <input
                type="number"
                min="0"
                step="any"
                value={form.cost_price}
                onChange={(e) => set("cost_price", e.target.value)}
                className={inputClass}
                placeholder="0"
              />
            </Field>
            <Field label="ລາຄາຂາຍ (₭) *">
              <input
                required
                type="number"
                min="0"
                step="any"
                value={form.price}
                onChange={(e) => set("price", e.target.value)}
                className={inputClass}
                placeholder="0"
              />
            </Field>
            <Field label="ຈຸດເຕືອນສິນຄ້າໃກ້ໝົດ" hint="ເມື່ອສະຕັອກເຫຼືອເທົ່າ ຫຼື ຕ່ຳກວ່ານີ້ຈະເຕືອນ">
              <input
                type="number"
                min="0"
                step="any"
                value={form.reorder_level}
                onChange={(e) => set("reorder_level", e.target.value)}
                className={inputClass}
                placeholder="10"
              />
            </Field>
            {!editing && (
              <Field label="ຈຳນວນເລີ່ມຕົ້ນ" hint="ຈຳນວນສິນຄ້າທີ່ມີຢູ່ໃນສາງຕອນນີ້">
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={form.opening_stock}
                  onChange={(e) => set("opening_stock", e.target.value)}
                  className={inputClass}
                  placeholder="0"
                />
              </Field>
            )}
          </div>

          <Field label="ລາຍລະອຽດ">
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              className={inputClass}
              placeholder="ຂໍ້ມູນເພີ່ມເຕີມກ່ຽວກັບສິນຄ້າ..."
            />
          </Field>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => set("active", e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            ເປີດຂາຍສິນຄ້ານີ້
          </label>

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

      <ImportProductsModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onDone={(message, tone) => {
          setToast({ message, tone });
          if (tone === "ok") router.refresh();
        }}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
