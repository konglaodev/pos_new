"use client";

import { useState } from "react";
import { Badge, Button, Card, Toast, type ToastState } from "./ui";
import { dateTime } from "@/lib/format";
import { post } from "@/lib/client";
import type { SyncLogEntry } from "@/lib/sync/state";

type SyncResult = {
  ok: boolean;
  durationMs: number;
  pushed: Record<string, number>;
  shops: string[];
  message?: string;
  retargeted?: boolean;
};

/** Friendly names for the counters the push reports. */
const LABELS: Record<string, string> = {
  shops: "ຮ້ານ",
  shops_removed: "ຮ້ານທີ່ລຶບ",
  users: "ຜູ້ໃຊ້",
  users_removed: "ຜູ້ໃຊ້ທີ່ລຶບ",
  products: "ສິນຄ້າ",
  products_removed: "ສິນຄ້າທີ່ລຶບ",
  stock_movements: "ການເຄື່ອນໄຫວສະຕັອກ",
  sales: "ບິນຂາຍ",
  sale_items: "ລາຍການໃນບິນ",
  payment_qr: "QR ຮັບເງິນ",
  payment_qr_removed: "QR ທີ່ລຶບ",
  images: "ຮູບພາບ",
};

export function SyncPanel({
  configured,
  runs,
}: {
  configured: boolean;
  runs: SyncLogEntry[];
}) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SyncResult | null>(null);
  const [history, setHistory] = useState(runs);
  const [toast, setToast] = useState<ToastState>(null);

  async function run(full: boolean) {
    setBusy(true);
    setResult(null);
    try {
      const res = await post<SyncResult>("/api/sync", { full });
      setResult(res);
      setToast({
        message: res.ok ? "ສົ່ງຂໍ້ມູນຂຶ້ນອອນລາຍສຳເລັດ" : `ສົ່ງບໍ່ສຳເລັດ: ${res.message}`,
        tone: res.ok ? "ok" : "error",
      });
      const status = await fetch("/api/sync").then((r) => r.json());
      setHistory(status.runs ?? []);
    } catch (err) {
      setToast({ message: (err as Error).message, tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  const last = history[0];

  return (
    <Card
      title="ຖານຂໍ້ມູນອອນລາຍ (PostgreSQL)"
      action={
        configured && (
          <div className="flex gap-2">
            <Button variant="secondary" disabled={busy} onClick={() => run(true)}>
              ສົ່ງໃໝ່ທັງໝົດ
            </Button>
            <Button disabled={busy} onClick={() => run(false)}>
              {busy ? "ກຳລັງສົ່ງ..." : "🔄 ສົ່ງຂໍ້ມູນຂຶ້ນດຽວນີ້"}
            </Button>
          </div>
        )
      }
    >
      {!configured ? (
        <div className="space-y-2 text-sm text-slate-600">
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800">
            ຍັງບໍ່ໄດ້ຕັ້ງຄ່າຖານຂໍ້ມູນອອນລາຍ — ລະບົບຍັງໃຊ້ງານປົກກະຕິທຸກຢ່າງ
          </p>
          <p>
            ເພີ່ມ <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono">DATABASE_URL</code>{" "}
            ໃສ່ໄຟລ໌ <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono">.env.local</code>{" "}
            ແລ້ວເປີດລະບົບໃໝ່
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-slate-500">
            ສົ່ງສຳເນົາຂໍ້ມູນ (ຮ້ານ, ຜູ້ໃຊ້, ສິນຄ້າ, ສະຕັອກ, ການຂາຍ, ຮູບພາບ) ຂຶ້ນຖານຂໍ້ມູນອອນລາຍ.
            ການຂາຍໜ້າຮ້ານຍັງໃຊ້ຂໍ້ມູນໃນເຄື່ອງ ຈຶ່ງຂາຍໄດ້ຕໍ່ເນື່ອງເຖິງອິນເຕີເນັດຈະຂາດ.
          </p>

          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-slate-500">ສົ່ງຫຼ້າສຸດ:</span>
            {last ? (
              <>
                <span className="font-medium text-slate-800">{dateTime(last.finished_at)}</span>
                {last.ok === 1 ? <Badge tone="green">ສຳເລັດ</Badge> : <Badge tone="red">ຜິດພາດ</Badge>}
                {last.ok !== 1 && last.message && (
                  <span className="text-red-600">{last.message}</span>
                )}
              </>
            ) : (
              <span className="text-slate-400">ຍັງບໍ່ເຄີຍສົ່ງ</span>
            )}
          </div>

          {result && (
            <div
              className={`rounded-xl border p-3 ${
                result.ok ? "border-emerald-200 bg-emerald-50" : "border-red-200 bg-red-50"
              }`}
            >
              {result.ok ? (
                <>
                  <div className="text-sm font-semibold text-emerald-800">
                    ສຳເລັດໃນ {result.durationMs} ms · {result.shops.length} ຮ້ານ
                  </div>
                  {result.retargeted && (
                    <div className="mt-1 text-sm text-emerald-700">
                      ກວດພົບວ່າປ່ຽນຖານຂໍ້ມູນອອນລາຍ — ໄດ້ສົ່ງຂໍ້ມູນທັງໝົດຂຶ້ນໃໝ່
                    </div>
                  )}
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-700">
                    {Object.entries(result.pushed).length === 0 ? (
                      <span className="text-slate-500">ບໍ່ມີຂໍ້ມູນໃໝ່</span>
                    ) : (
                      Object.entries(result.pushed).map(([key, count]) => (
                        <span key={key} className="tnum">
                          {LABELS[key] ?? key}: <strong>{count}</strong>
                        </span>
                      ))
                    )}
                  </div>
                </>
              ) : (
                <div className="text-sm text-red-700">{result.message}</div>
              )}
            </div>
          )}

          {history.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer text-slate-500">ປະຫວັດການສົ່ງ</summary>
              <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200">
                {history.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                    <span className="text-slate-600">{dateTime(r.finished_at)}</span>
                    {r.ok === 1 ? (
                      <Badge tone="green">ສຳເລັດ</Badge>
                    ) : (
                      <Badge tone="red">ຜິດພາດ</Badge>
                    )}
                    <span className="truncate text-xs text-slate-500">
                      {r.ok === 1 ? summarise(r.pushed) : r.message}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </Card>
  );
}

function summarise(pushed: string | null): string {
  if (!pushed) return "";
  try {
    const counts = JSON.parse(pushed) as Record<string, number>;
    const parts = Object.entries(counts).map(([k, v]) => `${LABELS[k] ?? k} ${v}`);
    return parts.length ? parts.join(" · ") : "ບໍ່ມີຂໍ້ມູນໃໝ່";
  } catch {
    return "";
  }
}
