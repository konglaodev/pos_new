"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, EmptyState, Modal, inputClass } from "@/components/ui";
import { Receipt, type ReceiptShop } from "@/components/Receipt";
import type { QrCode } from "@/components/QrDisplay";
import { api } from "@/lib/client";
import { PAYMENT_LABEL, dateOnly, dateTime, num, todayISO } from "@/lib/format";
import { useMoney } from "@/components/CurrencyProvider";
import type { DailyReportRow, Sale, SaleWithItems } from "@/lib/types";

type TopRow = { name: string; sku: string; qty: number; revenue: number };

export function ReportsClient({
  from,
  to,
  daily,
  sales,
  top,
  shop,
  qrCodes,
}: {
  from: string;
  to: string;
  daily: DailyReportRow[];
  sales: Sale[];
  top: TopRow[];
  shop: ReceiptShop;
  qrCodes: QrCode[];
}) {
  const router = useRouter();
  const { money, num: amount } = useMoney();
  const [range, setRange] = useState({ from, to });
  const [detail, setDetail] = useState<SaleWithItems | null>(null);
  const [loadingId, setLoadingId] = useState<number | null>(null);

  const totals = useMemo(
    () =>
      daily.reduce(
        (acc, d) => ({
          revenue: acc.revenue + d.revenue,
          profit: acc.profit + d.profit,
          items: acc.items + d.items_sold,
          count: acc.count + d.sales_count,
        }),
        { revenue: 0, profit: 0, items: 0, count: 0 },
      ),
    [daily],
  );

  const maxRevenue = Math.max(...daily.map((d) => d.revenue), 1);

  function apply(next: { from: string; to: string }) {
    setRange(next);
    const params = new URLSearchParams();
    if (next.from) params.set("from", next.from);
    if (next.to) params.set("to", next.to);
    router.push(params.toString() ? `/reports?${params}` : "/reports");
  }

  const presets = [
    { label: "ມື້ນີ້", from: todayISO(), to: todayISO() },
    { label: "7 ມື້ຜ່ານມາ", from: todayISO(-6), to: todayISO() },
    { label: "30 ມື້ຜ່ານມາ", from: todayISO(-29), to: todayISO() },
    { label: "ທັງໝົດ", from: "", to: "" },
  ];

  async function openSale(id: number) {
    setLoadingId(id);
    try {
      setDetail(await api<SaleWithItems>(`/api/sales/${id}`));
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">ລາຍງານການຂາຍ</h1>

      <Card bodyClass="p-3">
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-sm">
            <span className="mb-1 block font-medium text-slate-700">ຈາກວັນທີ</span>
            <input
              type="date"
              value={range.from}
              onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))}
              className={inputClass}
            />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium text-slate-700">ຫາວັນທີ</span>
            <input
              type="date"
              value={range.to}
              onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))}
              className={inputClass}
            />
          </label>
          <Button onClick={() => apply(range)}>ຄົ້ນຫາ</Button>
          <div className="ml-auto flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <button
                key={p.label}
                onClick={() => apply({ from: p.from, to: p.to })}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="ຍອດຂາຍລວມ" value={money(totals.revenue)} tone="text-brand-700" />
        <Stat label="ກຳໄລເບື້ອງຕົ້ນ" value={money(totals.profit)} tone="text-emerald-600" />
        <Stat label="ຈຳນວນບິນ" value={`${totals.count} ບິນ`} />
        <Stat label="ສິນຄ້າທີ່ຂາຍໄດ້" value={`${num(totals.items)} ຫົວໜ່ວຍ`} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="ຍອດຂາຍລາຍວັນ" bodyClass="p-0">
          {daily.length === 0 ? (
            <EmptyState>ຍັງບໍ່ມີຂໍ້ມູນການຂາຍ</EmptyState>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">ວັນທີ</th>
                    <th className="px-4 py-3 text-right font-semibold">ບິນ</th>
                    <th className="px-4 py-3 text-right font-semibold">ຈຳນວນ</th>
                    <th className="px-4 py-3 text-right font-semibold">ຍອດຂາຍ</th>
                    <th className="px-4 py-3 text-right font-semibold">ກຳໄລ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {daily.map((d) => (
                    <tr key={d.day} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-900">{dateOnly(d.day)}</div>
                        <div className="mt-1 h-1.5 w-full max-w-[160px] overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-brand-500"
                            style={{ width: `${(d.revenue / maxRevenue) * 100}%` }}
                          />
                        </div>
                      </td>
                      <td className="tnum px-4 py-2.5 text-right text-slate-600">
                        {d.sales_count}
                      </td>
                      <td className="tnum px-4 py-2.5 text-right text-slate-600">
                        {num(d.items_sold)}
                      </td>
                      <td className="tnum px-4 py-2.5 text-right font-semibold text-slate-900">
                        {amount(d.revenue)}
                      </td>
                      <td className="tnum px-4 py-2.5 text-right font-medium text-emerald-600">
                        {amount(d.profit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="ສິນຄ້າຂາຍດີ" bodyClass="p-0">
          {top.length === 0 ? (
            <EmptyState>ຍັງບໍ່ມີຂໍ້ມູນ</EmptyState>
          ) : (
            <ul className="divide-y divide-slate-100">
              {top.map((t, i) => (
                <li key={t.sku} className="flex items-center gap-3 px-4 py-2.5">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-slate-900">{t.name}</div>
                    <div className="tnum text-xs text-slate-500">ຂາຍໄດ້ {num(t.qty)} ຫົວໜ່ວຍ</div>
                  </div>
                  <span className="tnum text-sm font-semibold text-slate-900">
                    {money(t.revenue)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title={`ປະຫວັດການຂາຍ (${sales.length} ບິນ)`} bodyClass="p-0">
        {sales.length === 0 ? (
          <EmptyState>ຍັງບໍ່ມີການຂາຍໃນຊ່ວງນີ້</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">ເລກທີບິນ</th>
                  <th className="px-4 py-3 font-semibold">ວັນທີ-ເວລາ</th>
                  <th className="px-4 py-3 font-semibold">ຜູ້ຂາຍ</th>
                  <th className="px-4 py-3 text-right font-semibold">ຈຳນວນ</th>
                  <th className="px-4 py-3 text-right font-semibold">ສ່ວນຫຼຸດ</th>
                  <th className="px-4 py-3 text-right font-semibold">ຍອດລວມ</th>
                  <th className="px-4 py-3 font-semibold">ຊຳລະ</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sales.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono text-xs font-semibold text-brand-700">
                      {s.code}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{dateTime(s.created_at)}</td>
                    <td className="px-4 py-2.5 text-slate-600">{s.cashier ?? "—"}</td>
                    <td className="tnum px-4 py-2.5 text-right text-slate-600">
                      {num(s.item_count ?? 0)}
                    </td>
                    <td className="tnum px-4 py-2.5 text-right text-slate-500">
                      {s.discount > 0 ? amount(s.discount) : "—"}
                    </td>
                    <td className="tnum px-4 py-2.5 text-right font-bold text-slate-900">
                      {amount(s.total)}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {PAYMENT_LABEL[s.payment_method] ?? s.payment_method}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Button
                        variant="ghost"
                        disabled={loadingId === s.id}
                        onClick={() => openSale(s.id)}
                      >
                        {loadingId === s.id ? "..." : "ເບິ່ງບິນ"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={!!detail} title="ລາຍລະອຽດໃບບິນ" onClose={() => setDetail(null)}>
        {detail && (
          <div className="space-y-4">
            <Receipt sale={detail} shop={shop} qr={qrCodes[0] ?? null} />
            <div className="no-print flex justify-end gap-2 border-t border-slate-200 pt-4">
              <Button variant="secondary" onClick={() => setDetail(null)}>
                ປິດ
              </Button>
              <Button onClick={() => window.print()}>🖨️ ພິມໃບບິນ</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`tnum text-lg font-bold ${tone ?? "text-slate-900"}`}>{value}</div>
    </div>
  );
}
