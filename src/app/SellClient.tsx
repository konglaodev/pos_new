"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge, Button, Card, EmptyState, Modal, Toast, inputClass, type ToastState } from "@/components/ui";
import { api, post } from "@/lib/client";
import { num } from "@/lib/format";
import { useMoney } from "@/components/CurrencyProvider";
import type { CartLine, Product, SaleWithItems } from "@/lib/types";
import { Receipt } from "@/components/Receipt";
import { ProductImage } from "@/components/ProductImage";
import { QrFullScreen, QrImage, QrPicker, type QrCode } from "@/components/QrDisplay";
import type { ReceiptShop } from "@/components/Receipt";

type Summary = { sales_count: number; revenue: number; products: number; lowStock: number };

export function SellClient({
  products,
  categories,
  summary,
  showMoney,
  canSeeStockPage,
  shop,
  qrCodes,
}: {
  products: Product[];
  categories: string[];
  summary: Summary;
  /** Sellers don't get to see the day's takings or the low-stock count. */
  showMoney: boolean;
  canSeeStockPage: boolean;
  shop: ReceiptShop;
  qrCodes: QrCode[];
}) {
  const router = useRouter();
  const { money, steps } = useMoney();
  const scanRef = useRef<HTMLInputElement>(null);

  const [scan, setScan] = useState("");
  const [category, setCategory] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [toast, setToast] = useState<ToastState>(null);

  const [payOpen, setPayOpen] = useState(false);
  const [discount, setDiscount] = useState("");
  const [paid, setPaid] = useState("");
  const [method, setMethod] = useState("cash");
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<SaleWithItems | null>(null);
  // Which bank's QR is on screen; also the one printed on a QR receipt.
  const [qrId, setQrId] = useState<number | null>(qrCodes[0]?.id ?? null);
  const [qrScreenOpen, setQrScreenOpen] = useState(false);
  const [receiptQr, setReceiptQr] = useState<QrCode | null>(null);
  const selectedQr = qrCodes.find((q) => q.id === qrId) ?? qrCodes[0] ?? null;

  /* --------------------------------- cart -------------------------------- */

  const addToCart = useCallback((product: Product, qty = 1) => {
    let problem: string | null = null;

    setCart((lines) => {
      const existing = lines.find((l) => l.product_id === product.id);
      const nextQty = (existing?.qty ?? 0) + qty;

      if (nextQty > product.stock) {
        problem = `"${product.name}" ສະຕັອກເຫຼືອ ${num(product.stock)} ${product.unit}`;
        return lines;
      }
      if (existing) {
        return lines.map((l) =>
          l.product_id === product.id ? { ...l, qty: nextQty, stock: product.stock } : l,
        );
      }
      return [
        ...lines,
        {
          product_id: product.id,
          sku: product.sku,
          name: product.name,
          image: product.image,
          unit: product.unit,
          price: product.price,
          cost_price: product.cost_price,
          qty,
          stock: product.stock,
        },
      ];
    });

    if (problem) setToast({ message: problem, tone: "error" });
  }, []);

  const setQty = (productId: number, qty: number) =>
    setCart((lines) =>
      lines.flatMap((l) => {
        if (l.product_id !== productId) return [l];
        if (qty <= 0) return [];
        if (qty > l.stock) {
          setToast({ message: `ສະຕັອກເຫຼືອ ${num(l.stock)} ${l.unit}`, tone: "error" });
          return [{ ...l, qty: l.stock }];
        }
        return [{ ...l, qty }];
      }),
    );

  const removeLine = (productId: number) =>
    setCart((lines) => lines.filter((l) => l.product_id !== productId));

  const clearCart = () => {
    setCart([]);
    setDiscount("");
    setPaid("");
  };

  /* ------------------------------- totals -------------------------------- */

  const subtotal = useMemo(() => cart.reduce((s, l) => s + l.price * l.qty, 0), [cart]);
  const discountValue = Math.min(Math.max(Number(discount) || 0, 0), subtotal);
  const total = subtotal - discountValue;
  const paidValue = Number(paid) || 0;
  const change = paidValue - total;

  /* -------------------------------- scan --------------------------------- */

  const focusScan = useCallback(() => scanRef.current?.focus(), []);

  async function onScanSubmit(e: React.FormEvent) {
    e.preventDefault();
    const code = scan.trim();
    if (!code) return;

    // Match against already-loaded products first — instant, no round trip.
    const local = products.find((p) => p.sku === code);
    if (local) {
      addToCart(local);
      setScan("");
      return;
    }

    try {
      const res = await api<{ match: Product | null; candidates: Product[] }>(
        `/api/products/lookup?code=${encodeURIComponent(code)}`,
      );
      if (res.match) {
        addToCart(res.match);
        setScan("");
      } else {
        setToast({ message: "ພົບຫຼາຍລາຍການ — ກະລຸນາເລືອກຈາກລາຍການດ້ານລຸ່ມ", tone: "error" });
      }
    } catch (err) {
      setToast({ message: (err as Error).message, tone: "error" });
    }
  }

  // F2 jumps back to the scanner box from anywhere on the page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        focusScan();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focusScan]);

  /* ------------------------------ checkout ------------------------------- */

  function openPay() {
    if (!cart.length) return;
    setPaid("");
    setPayOpen(true);
  }

  async function checkout(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const sale = await post<SaleWithItems>("/api/sales", {
        items: cart.map((l) => ({ product_id: l.product_id, qty: l.qty, price: l.price })),
        discount: discountValue,
        paid: paidValue || total,
        payment_method: method,
      });
      setPayOpen(false);
      setReceiptQr(method === "qr" ? selectedQr : null);
      setReceipt(sale);
      clearCart();
      router.refresh();
    } catch (err) {
      setToast({ message: (err as Error).message, tone: "error" });
    } finally {
      setSubmitting(false);
    }
  }

  /* ------------------------------- catalogue ----------------------------- */

  const visible = useMemo(() => {
    const q = scan.trim().toLowerCase();
    return products.filter((p) => {
      if (category && p.category !== category) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
    });
  }, [products, scan, category]);

  return (
    <div className="space-y-4">
      <div className="no-print grid grid-cols-2 gap-3 lg:grid-cols-4">
        {showMoney && (
          <Stat label="ຍອດຂາຍມື້ນີ້" value={money(summary.revenue)} tone="text-emerald-600" />
        )}
        <Stat label="ຈຳນວນບິນມື້ນີ້" value={`${summary.sales_count} ບິນ`} />
        <Stat label="ສິນຄ້າທັງໝົດ" value={`${summary.products} ລາຍການ`} />
        {canSeeStockPage && (
          <Stat
            label="ສິນຄ້າໃກ້ໝົດ"
            value={`${summary.lowStock} ລາຍການ`}
            tone={summary.lowStock ? "text-red-600" : undefined}
          />
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        {/* ------------------------------ catalogue ------------------------------ */}
        <div className="space-y-3 lg:col-span-3">
          <Card bodyClass="p-3">
            <form onSubmit={onScanSubmit} className="space-y-3">
              <div className="flex gap-2">
                <input
                  ref={scanRef}
                  autoFocus
                  value={scan}
                  onChange={(e) => setScan(e.target.value)}
                  placeholder="ສະແກນບາໂຄດ ຫຼື ພິມຊື່ສິນຄ້າ… (F2)"
                  className={`${inputClass} py-3 text-base`}
                  autoComplete="off"
                />
                <Button type="submit" className="shrink-0 px-6">
                  ເພີ່ມ
                </Button>
                {qrCodes.length > 0 && (
                  <Button
                    type="button"
                    variant="secondary"
                    className="shrink-0"
                    onClick={() => setQrScreenOpen(true)}
                    title="ສະແດງ QR ໃຫ້ລູກຄ້າສະແກນ"
                  >
                    📱 QR
                  </Button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <CategoryChip active={!category} onClick={() => setCategory("")}>
                  ທັງໝົດ
                </CategoryChip>
                {categories.map((c) => (
                  <CategoryChip
                    key={c}
                    active={category === c}
                    onClick={() => setCategory(category === c ? "" : c)}
                  >
                    {c}
                  </CategoryChip>
                ))}
              </div>
            </form>
          </Card>

          {visible.length === 0 ? (
            <Card>
              <EmptyState>ບໍ່ພົບສິນຄ້າ</EmptyState>
            </Card>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {visible.map((p) => {
                const out = p.stock <= 0;
                const low = !out && p.reorder_level > 0 && p.stock <= p.reorder_level;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={out}
                    onClick={() => {
                      addToCart(p);
                      focusScan();
                    }}
                    className={`flex flex-col overflow-hidden rounded-xl border bg-white text-left shadow-sm transition ${
                      out
                        ? "cursor-not-allowed border-slate-200 opacity-55"
                        : "border-slate-200 hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-md active:translate-y-0"
                    }`}
                  >
                    <ProductImage
                      src={p.image}
                      name={p.name}
                      rounded="rounded-none"
                      className="aspect-[4/3] w-full text-3xl"
                    />
                    <div className="flex flex-1 flex-col p-3">
                      <span className="line-clamp-2 min-h-[2.9rem] text-sm font-semibold text-slate-900">
                        {p.name}
                      </span>
                      <span className="tnum mt-auto pt-1 text-base font-bold text-brand-700">
                        {money(p.price)}
                      </span>
                      <span className="tnum mt-1 text-xs text-slate-500">
                        {out ? (
                          <Badge tone="red">ໝົດສະຕັອກ</Badge>
                        ) : low ? (
                          <Badge tone="amber">
                            ເຫຼືອ {num(p.stock)} {p.unit}
                          </Badge>
                        ) : (
                          `ເຫຼືອ ${num(p.stock)} ${p.unit}`
                        )}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* --------------------------------- cart -------------------------------- */}
        <div className="lg:col-span-2">
          <Card
            className="sticky top-20"
            bodyClass="p-0"
            title={`🛒 ຕະກ້າ (${cart.length})`}
            action={
              cart.length > 0 && (
                <Button variant="ghost" onClick={clearCart}>
                  ລ້າງຕະກ້າ
                </Button>
              )
            }
          >
            {cart.length === 0 ? (
              <EmptyState>ຍັງບໍ່ມີສິນຄ້າໃນຕະກ້າ</EmptyState>
            ) : (
              <ul className="max-h-[380px] divide-y divide-slate-100 overflow-auto">
                {cart.map((l) => (
                  <li key={l.product_id} className="px-3 py-2.5">
                    <div className="flex items-start gap-2">
                      <ProductImage
                        src={l.image}
                        name={l.name}
                        className="h-10 w-10 shrink-0 text-xs"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-slate-900">{l.name}</div>
                        <div className="tnum text-xs text-slate-500">
                          {money(l.price)} × {num(l.qty)} {l.unit}
                        </div>
                      </div>
                      <div className="tnum shrink-0 text-sm font-bold text-slate-900">
                        {money(l.price * l.qty)}
                      </div>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <QtyButton onClick={() => setQty(l.product_id, l.qty - 1)}>−</QtyButton>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={l.qty}
                        onChange={(e) => setQty(l.product_id, Number(e.target.value))}
                        className="tnum w-16 rounded-lg border border-slate-300 px-2 py-1 text-center text-sm"
                      />
                      <QtyButton onClick={() => setQty(l.product_id, l.qty + 1)}>+</QtyButton>
                      <button
                        onClick={() => removeLine(l.product_id)}
                        className="ml-auto rounded-lg px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                      >
                        ລຶບ
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="space-y-2 border-t border-slate-200 p-4">
              <Row label="ຍອດລວມ" value={money(subtotal)} />
              <label className="flex items-center justify-between gap-2 text-sm text-slate-600">
                <span>ສ່ວນຫຼຸດ</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  placeholder="0"
                  className="tnum w-28 rounded-lg border border-slate-300 px-2 py-1 text-right text-sm"
                />
              </label>
              <div className="flex items-center justify-between border-t border-dashed border-slate-300 pt-2">
                <span className="font-semibold text-slate-700">ຍອດຕ້ອງຈ່າຍ</span>
                <span className="tnum text-2xl font-bold text-brand-700">{money(total)}</span>
              </div>
              <Button
                onClick={openPay}
                disabled={!cart.length}
                variant="success"
                className="w-full py-3 text-base"
              >
                ຈ່າຍເງິນ
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {/* ------------------------------- payment ------------------------------- */}
      <Modal open={payOpen} title="ຮັບຊຳລະເງິນ" onClose={() => setPayOpen(false)}>
        <form onSubmit={checkout} className="space-y-4">
          <div className="rounded-xl bg-slate-50 p-4 text-center">
            <div className="text-sm text-slate-500">ຍອດຕ້ອງຈ່າຍ</div>
            <div className="tnum text-3xl font-bold text-brand-700">{money(total)}</div>
          </div>

          <div>
            <span className="mb-1 block text-sm font-medium text-slate-700">ຊ່ອງທາງຊຳລະ</span>
            <div className="grid grid-cols-3 gap-2">
              {[
                { v: "cash", l: "ເງິນສົດ" },
                { v: "transfer", l: "ໂອນເງິນ" },
                { v: "qr", l: "ສະແກນ QR" },
              ].map((m) => (
                <button
                  key={m.v}
                  type="button"
                  onClick={() => setMethod(m.v)}
                  className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
                    method === m.v
                      ? "border-brand-500 bg-brand-50 text-brand-700"
                      : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {m.l}
                </button>
              ))}
            </div>
          </div>

          {method === "qr" &&
            (qrCodes.length === 0 ? (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                ຍັງບໍ່ມີ QR ຮັບເງິນ — ເພີ່ມໄດ້ທີ່ໜ້າ ⚙️ ຕັ້ງຄ່າ
              </p>
            ) : (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <QrPicker codes={qrCodes} selectedId={selectedQr?.id ?? null} onSelect={setQrId} />
                {selectedQr && <QrImage qr={selectedQr} size={200} />}
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  onClick={() => setQrScreenOpen(true)}
                >
                  ⛶ ສະແດງເຕັມຈໍໃຫ້ລູກຄ້າສະແກນ
                </Button>
              </div>
            ))}

          <div>
            <span className="mb-1 block text-sm font-medium text-slate-700">ຮັບເງິນມາ</span>
            <input
              autoFocus
              type="number"
              min="0"
              step="any"
              value={paid}
              onChange={(e) => setPaid(e.target.value)}
              placeholder={String(total)}
              className={`${inputClass} tnum py-3 text-right text-xl font-bold`}
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              <QuickCash onPick={setPaid} amount={total} steps={steps} money={money} />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3">
            <span className="font-medium text-slate-700">ເງິນທອນ</span>
            <span
              className={`tnum text-xl font-bold ${
                change < 0 ? "text-red-600" : "text-emerald-600"
              }`}
            >
              {money(Math.max(change, 0))}
            </span>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button type="button" variant="secondary" onClick={() => setPayOpen(false)}>
              ຍົກເລີກ
            </Button>
            <Button
              type="submit"
              variant="success"
              disabled={submitting || (paid !== "" && change < 0)}
            >
              {submitting ? "ກຳລັງບັນທຶກ..." : "ຢືນຢັນການຂາຍ"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ------------------------------- receipt ------------------------------- */}
      <Modal
        open={!!receipt}
        title="ຂາຍສຳເລັດ ✅"
        onClose={() => {
          setReceipt(null);
          focusScan();
        }}
      >
        {receipt && (
          <div className="space-y-4">
            <Receipt sale={receipt} shop={shop} qr={receiptQr} />
            <div className="no-print flex justify-end gap-2 border-t border-slate-200 pt-4">
              <Button
                variant="secondary"
                onClick={() => {
                  setReceipt(null);
                  focusScan();
                }}
              >
                ປິດ
              </Button>
              <Button onClick={() => window.print()}>🖨️ ພິມໃບບິນ</Button>
            </div>
          </div>
        )}
      </Modal>

      <QrFullScreen
        codes={qrCodes}
        open={qrScreenOpen}
        onClose={() => setQrScreenOpen(false)}
        selectedId={selectedQr?.id ?? null}
        onSelect={setQrId}
        amountLabel={total > 0 ? money(total) : undefined}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

/* ------------------------------- small bits ------------------------------ */

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`tnum text-lg font-bold ${tone ?? "text-slate-900"}`}>{value}</div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-sm text-slate-600">
      <span>{label}</span>
      <span className="tnum font-medium text-slate-900">{value}</span>
    </div>
  );
}

function QtyButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-8 w-8 rounded-lg border border-slate-300 bg-white text-lg font-bold leading-none text-slate-600 hover:bg-slate-100"
    >
      {children}
    </button>
  );
}

/** Suggests the exact amount plus the next round notes above it. The ladder
 *  comes from the shop's currency — 100,000 kip and 100 baht are not the same. */
function QuickCash({
  amount,
  onPick,
  steps,
  money,
}: {
  amount: number;
  onPick: (v: string) => void;
  steps: number[];
  money: (v: number) => string;
}) {
  const options = [amount, ...steps.map((s) => Math.ceil(amount / s) * s)]
    .filter((v, i, arr) => v > 0 && arr.indexOf(v) === i)
    .slice(0, 5);

  return (
    <>
      {options.map((v) => (
        <button
          key={v}
          type="button"
          onClick={() => onPick(String(v))}
          className="tnum rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          {money(v)}
        </button>
      ))}
    </>
  );
}

function CategoryChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-3 py-1 text-xs font-medium transition ${
        active
          ? "bg-brand-600 text-white"
          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
      }`}
    >
      {children}
    </button>
  );
}
