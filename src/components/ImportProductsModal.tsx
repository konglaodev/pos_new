"use client";

import { useRef, useState } from "react";
import { Badge, Button, Modal } from "./ui";
import { post } from "@/lib/client";
import { num } from "@/lib/format";
import { useMoney } from "./CurrencyProvider";
import type { ImportReview, ImportResult, ReviewRow } from "@/lib/importProducts";

const ACTION_BADGE: Record<ReviewRow["action"], { label: string; tone: "green" | "blue" | "red" }> =
  {
    create: { label: "ໃໝ່", tone: "green" },
    update: { label: "ອັບເດດ", tone: "blue" },
    error: { label: "ຜິດພາດ", tone: "red" },
  };

export function ImportProductsModal({
  open,
  onClose,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  onDone: (message: string, tone: "ok" | "error") => void;
}) {
  const { num: amount } = useMoney();
  const fileRef = useRef<HTMLInputElement>(null);
  const [filename, setFilename] = useState("");
  const [review, setReview] = useState<ImportReview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setFilename("");
    setReview(null);
    setError(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  function close() {
    reset();
    onClose();
  }

  async function pickFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    setReview(null);
    setFilename(file.name);

    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/products/import", { method: "POST", body });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error((data as { error?: string })?.error ?? "ອ່ານໄຟລ໌ບໍ່ໄດ້");
      setReview(data as ImportReview);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function confirm() {
    if (!review) return;
    setBusy(true);
    try {
      const usable = review.rows.filter((r) => r.action !== "error");
      const result = await post<ImportResult>("/api/products/import", { rows: usable });
      const parts = [
        result.created ? `ເພີ່ມໃໝ່ ${result.created}` : "",
        result.updated ? `ອັບເດດ ${result.updated}` : "",
        result.stockAdjusted ? `ປັບສະຕັອກ ${result.stockAdjusted}` : "",
        result.skipped ? `ຂ້າມ ${result.skipped}` : "",
      ].filter(Boolean);
      onDone(`ນຳເຂົ້າສຳເລັດ — ${parts.join(" · ")} ລາຍການ`, "ok");
      close();
    } catch (err) {
      onDone((err as Error).message, "error");
      setBusy(false);
    }
  }

  const summary = review?.summary;
  const usableCount = (summary?.create ?? 0) + (summary?.update ?? 0);

  return (
    <Modal open={open} wide title="ນຳເຂົ້າສິນຄ້າຈາກ Excel" onClose={close}>
      <div className="space-y-4">
        {!review && (
          <>
            <ol className="space-y-1.5 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
              <li>
                1. ດາວໂຫຼດແບບຟອມຕົວຢ່າງ ແລ້ວຕື່ມຂໍ້ມູນສິນຄ້າໃສ່
              </li>
              <li>2. ອັບໂຫຼດໄຟລ໌ຄືນ — ລະບົບຈະໃຫ້ກວດເບິ່ງກ່ອນບັນທຶກ</li>
              <li>
                3. ບາໂຄດທີ່ມີຢູ່ແລ້ວຈະຖືກ<span className="font-medium">ອັບເດດ</span>,
                ບາໂຄດໃໝ່ຈະຖືກ<span className="font-medium">ເພີ່ມ</span>
              </li>
            </ol>

            <div className="flex flex-wrap gap-2">
              {/* A real <a> — this is a file download, not a page. next/link
                  would client-side navigate and never trigger the download. */}
              <a
                href="/api/products/import/template"
                download
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                ⬇️ ດາວໂຫຼດແບບຟອມ (.xlsx)
              </a>
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.csv"
                className="hidden"
                onChange={(e) => pickFile(e.target.files?.[0])}
              />
              <Button disabled={busy} onClick={() => fileRef.current?.click()}>
                {busy ? "ກຳລັງອ່ານໄຟລ໌..." : "📄 ເລືອກໄຟລ໌ Excel"}
              </Button>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {error}
              </p>
            )}
          </>
        )}

        {review && summary && (
          <>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-medium text-slate-700">{filename}</span>
              <Badge tone="green">ໃໝ່ {summary.create}</Badge>
              <Badge tone="blue">ອັບເດດ {summary.update}</Badge>
              {summary.error > 0 && <Badge tone="red">ຜິດພາດ {summary.error}</Badge>}
              {summary.skippedBlank > 0 && (
                <span className="text-xs text-slate-500">
                  ຂ້າມແຖວວ່າງ {summary.skippedBlank}
                </span>
              )}
            </div>

            {summary.error > 0 && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                ແຖວທີ່ຜິດພາດຈະຖືກຂ້າມ — ແຖວອື່ນຍັງນຳເຂົ້າໄດ້ຕາມປົກກະຕິ
              </p>
            )}

            <div className="max-h-[45vh] overflow-auto rounded-lg border border-slate-200">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="sticky top-0 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-3 py-2 font-semibold">ແຖວ</th>
                    <th className="px-3 py-2 font-semibold">ສະຖານະ</th>
                    <th className="px-3 py-2 font-semibold">ບາໂຄດ</th>
                    <th className="px-3 py-2 font-semibold">ຊື່ສິນຄ້າ</th>
                    <th className="px-3 py-2 text-right font-semibold">ລາຄາຂາຍ</th>
                    <th className="px-3 py-2 text-right font-semibold">ຈຳນວນ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {review.rows.map((r) => (
                    <tr key={r.row} className={r.action === "error" ? "bg-red-50" : ""}>
                      <td className="px-3 py-1.5 text-xs text-slate-400">{r.row}</td>
                      <td className="px-3 py-1.5">
                        <Badge tone={ACTION_BADGE[r.action].tone}>
                          {ACTION_BADGE[r.action].label}
                        </Badge>
                      </td>
                      <td className="px-3 py-1.5 font-mono text-xs text-slate-600">
                        {r.sku || "—"}
                      </td>
                      <td className="px-3 py-1.5">
                        <div className="text-slate-900">{r.name || r.current?.name || "—"}</div>
                        {r.errors.length > 0 && (
                          <div className="text-xs text-red-600">{r.errors.join(" · ")}</div>
                        )}
                      </td>
                      <td className="tnum px-3 py-1.5 text-right text-slate-700">
                        {r.price === null || Number.isNaN(r.price) ? (
                          r.current ? (
                            <span className="text-slate-400">{amount(r.current.price)}</span>
                          ) : (
                            "—"
                          )
                        ) : (
                          amount(r.price)
                        )}
                      </td>
                      <td className="tnum px-3 py-1.5 text-right text-slate-700">
                        {r.stock === null || Number.isNaN(r.stock) ? "—" : num(r.stock)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4">
              <Button variant="secondary" onClick={reset} disabled={busy}>
                ເລືອກໄຟລ໌ໃໝ່
              </Button>
              <Button variant="secondary" onClick={close} disabled={busy}>
                ຍົກເລີກ
              </Button>
              <Button variant="success" onClick={confirm} disabled={busy || usableCount === 0}>
                {busy ? "ກຳລັງນຳເຂົ້າ..." : `ຢືນຢັນນຳເຂົ້າ ${usableCount} ລາຍການ`}
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
