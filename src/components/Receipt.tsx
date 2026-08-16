import { PAYMENT_LABEL, dateTime, num } from "@/lib/format";
import { formatMoney, formatNumber } from "@/lib/currency";
import type { SaleWithItems } from "@/lib/types";
import type { QrCode } from "./QrDisplay";

/** Just the header fields a receipt needs from the shop record. */
export type ReceiptShop = {
  name: string;
  address?: string | null;
  phone?: string | null;
  tax_id?: string | null;
  currency?: string | null;
};

/**
 * 80mm thermal-friendly receipt. The `print-area` class is what the print
 * stylesheet in globals.css keeps visible — everything else is hidden.
 */
export function Receipt({
  sale,
  shop,
  qr,
}: {
  sale: SaleWithItems;
  shop: ReceiptShop;
  /** Printed only for QR sales — no point spending paper on a cash receipt. */
  qr?: QrCode | null;
}) {
  // Taken from the shop record rather than context, so a reprint always shows
  // the currency in the same form as the original sale.
  const money = (v: number) => formatMoney(shop.currency, v);
  const amount = (v: number) => formatNumber(shop.currency, v);

  return (
    <div className="print-area mx-auto max-w-[320px] rounded-lg border border-slate-200 bg-white p-4 text-[13px] text-black">
      <header className="text-center">
        <h3 className="text-base font-bold">{shop.name}</h3>
        {shop.address && <p className="text-[11px] leading-snug">{shop.address}</p>}
        {shop.phone && <p className="text-[11px]">ໂທ: {shop.phone}</p>}
        {shop.tax_id && <p className="text-[11px]">ເລກປະຈຳຕົວຜູ້ເສຍພາສີ: {shop.tax_id}</p>}
      </header>

      <div className="my-2 border-t border-dashed border-black" />

      <div className="flex justify-between text-[11px]">
        <span>ເລກທີບິນ: {sale.code}</span>
      </div>
      <div className="text-[11px]">ວັນທີ: {dateTime(sale.created_at)}</div>
      {sale.cashier && <div className="text-[11px]">ຜູ້ຂາຍ: {sale.cashier}</div>}

      <div className="my-2 border-t border-dashed border-black" />

      <table className="w-full">
        <thead>
          <tr className="text-left text-[11px]">
            <th className="pb-1 font-semibold">ລາຍການ</th>
            <th className="pb-1 text-right font-semibold">ຈຳນວນ</th>
            <th className="pb-1 text-right font-semibold">ລວມ</th>
          </tr>
        </thead>
        <tbody>
          {sale.items.map((item) => (
            <tr key={item.id} className="align-top">
              <td className="py-0.5 pr-1">
                {item.name}
                <div className="text-[10px]">{money(item.price)}</div>
              </td>
              <td className="tnum py-0.5 text-right">{num(item.qty)}</td>
              <td className="tnum py-0.5 text-right">{amount(item.line_total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="my-2 border-t border-dashed border-black" />

      <Line label="ຍອດລວມ" value={money(sale.subtotal)} />
      {sale.discount > 0 && <Line label="ສ່ວນຫຼຸດ" value={`- ${money(sale.discount)}`} />}
      <div className="my-1 border-t border-black" />
      <Line label="ຍອດຕ້ອງຈ່າຍ" value={money(sale.total)} bold />
      <Line
        label={`ຮັບເງິນ (${PAYMENT_LABEL[sale.payment_method] ?? sale.payment_method})`}
        value={money(sale.paid)}
      />
      <Line label="ເງິນທອນ" value={money(sale.change_due)} />

      {qr && sale.payment_method === "qr" && (
        <>
          <div className="my-2 border-t border-dashed border-black" />
          <div className="text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/uploads/${qr.image}`}
              alt={`QR ${qr.label}`}
              className="mx-auto h-32 w-32 object-contain"
            />
            <div className="text-[11px] font-semibold">{qr.label}</div>
            {qr.note && <div className="text-[10px]">{qr.note}</div>}
          </div>
        </>
      )}

      <div className="my-2 border-t border-dashed border-black" />

      <p className="text-center text-[11px]">ຂອບໃຈທີ່ອຸດໜູນ 🙏</p>
    </div>
  );
}

function Line({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between ${bold ? "text-[15px] font-bold" : ""}`}>
      <span>{label}</span>
      <span className="tnum">{value}</span>
    </div>
  );
}
