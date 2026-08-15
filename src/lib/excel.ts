import ExcelJS from "exceljs";
import { Readable } from "node:stream";

/** One spreadsheet row, already mapped onto product fields. */
export type ImportRow = {
  /** 1-based row number in the sheet, for error messages. */
  row: number;
  sku: string;
  name: string;
  category: string | null;
  unit: string | null;
  cost_price: number | null;
  price: number | null;
  reorder_level: number | null;
  description: string | null;
  stock: number | null;
};

type Field = Exclude<keyof ImportRow, "row">;

/**
 * Accepted column headings, Lao and English. Compared after lower-casing and
 * stripping spaces/underscores, so "Cost Price" and "cost_price" both match.
 */
const HEADER_ALIASES: Record<Field, string[]> = {
  sku: ["sku", "barcode", "code", "productcode", "ບາໂຄດ", "ລະຫັດ", "ລະຫັດສິນຄ້າ"],
  name: ["name", "product", "productname", "ຊື່", "ຊື່ສິນຄ້າ", "ສິນຄ້າ"],
  category: ["category", "type", "group", "ໝວດ", "ໝວດສິນຄ້າ", "ປະເພດ"],
  unit: ["unit", "uom", "ຫົວໜ່ວຍ"],
  cost_price: ["cost", "costprice", "buyprice", "ຕົ້ນທຶນ", "ລາຄາຕົ້ນທຶນ", "ລາຄາຊື້"],
  price: ["price", "sellprice", "sellingprice", "ລາຄາ", "ລາຄາຂາຍ"],
  reorder_level: [
    "reorder",
    "reorderlevel",
    "minstock",
    "min",
    "ຈຸດເຕືອນ",
    "ຈຸດສັ່ງຊື້",
    "ສະຕັອກຂັ້ນຕ່ຳ",
  ],
  description: ["description", "detail", "note", "ລາຍລະອຽດ", "ໝາຍເຫດ"],
  stock: ["stock", "qty", "quantity", "onhand", "ຈຳນວນ", "ສະຕັອກ", "ຈຳນວນຄົງເຫຼືອ"],
};

const normalise = (s: string) =>
  s.toLowerCase().replace(/[\s_\-.]/g, "").replace(/\(.*?\)/g, "").trim();

/** Read whatever exceljs handed back as plain display text. */
function cellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value instanceof Date) return value.toISOString();

  if (typeof value === "object") {
    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText.map((t) => t.text).join("").trim();
    }
    if ("text" in value && typeof value.text === "string") return value.text.trim();
    if ("result" in value) return cellText(value.result as ExcelJS.CellValue);
    if ("formula" in value) return "";
  }
  return String(value).trim();
}

/** Accepts "12,000", "12000 ₭", "12 000". Returns null when there's nothing there. */
function cellNumber(value: ExcelJS.CellValue): number | null | "invalid" {
  const text = cellText(value).replace(/[,\s₭]/g, "");
  if (text === "") return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : "invalid";
}

export class ImportError extends Error {}

export const MAX_IMPORT_ROWS = 2000;

/**
 * Parse an uploaded .xlsx or .csv into rows. Throws ImportError on bad input.
 * Takes an ArrayBuffer because exceljs declares its own `Buffer` interface,
 * which doesn't line up with Node's.
 */
export async function parseProductWorkbook(
  data: ArrayBuffer,
  filename: string,
): Promise<{ rows: ImportRow[]; skippedBlank: number }> {
  const workbook = new ExcelJS.Workbook();
  const isCsv = filename.toLowerCase().endsWith(".csv");

  try {
    if (isCsv) {
      // Strip a UTF-8 BOM so the first header doesn't come through mangled.
      const text = Buffer.from(data).toString("utf8").replace(/^﻿/, "");
      await workbook.csv.read(Readable.from([text]));
    } else {
      await workbook.xlsx.load(data);
    }
  } catch {
    throw new ImportError("ອ່ານໄຟລ໌ບໍ່ໄດ້ — ຮອງຮັບສະເພາະ .xlsx ແລະ .csv");
  }

  const sheet = workbook.worksheets[0];
  if (!sheet || sheet.rowCount === 0) throw new ImportError("ໄຟລ໌ນີ້ບໍ່ມີຂໍ້ມູນ");

  // Map spreadsheet columns onto fields using the header row.
  const columns = new Map<Field, number>();
  const headerRow = sheet.getRow(1);
  headerRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
    const key = normalise(cellText(cell.value));
    if (!key) return;
    for (const [field, aliases] of Object.entries(HEADER_ALIASES) as [Field, string[]][]) {
      if (!columns.has(field) && aliases.includes(key)) columns.set(field, colNumber);
    }
  });

  if (!columns.has("sku") || !columns.has("name")) {
    throw new ImportError(
      "ບໍ່ພົບຫົວຕາຕະລາງ — ຕ້ອງມີຢ່າງໜ້ອຍຖັນ 'ບາໂຄດ' ແລະ 'ຊື່ສິນຄ້າ' ຢູ່ແຖວທຳອິດ",
    );
  }

  const text = (r: ExcelJS.Row, f: Field) => {
    const col = columns.get(f);
    return col ? cellText(r.getCell(col).value) : "";
  };
  const number = (r: ExcelJS.Row, f: Field) => {
    const col = columns.get(f);
    if (!col) return null;
    const v = cellNumber(r.getCell(col).value);
    return v === "invalid" ? NaN : v;
  };

  const rows: ImportRow[] = [];
  let skippedBlank = 0;

  for (let i = 2; i <= sheet.rowCount; i++) {
    const r = sheet.getRow(i);
    const sku = text(r, "sku");
    const name = text(r, "name");

    // Entirely empty line — spreadsheets are full of these.
    if (!sku && !name && !text(r, "price") && !text(r, "stock")) {
      skippedBlank++;
      continue;
    }
    if (rows.length >= MAX_IMPORT_ROWS) {
      throw new ImportError(`ນຳເຂົ້າໄດ້ສູງສຸດ ${MAX_IMPORT_ROWS} ແຖວຕໍ່ຄັ້ງ`);
    }

    rows.push({
      row: i,
      sku,
      name,
      category: text(r, "category") || null,
      unit: text(r, "unit") || null,
      cost_price: number(r, "cost_price"),
      price: number(r, "price"),
      reorder_level: number(r, "reorder_level"),
      description: text(r, "description") || null,
      stock: number(r, "stock"),
    });
  }

  if (rows.length === 0) throw new ImportError("ບໍ່ພົບຂໍ້ມູນສິນຄ້າໃນໄຟລ໌");
  return { rows, skippedBlank };
}

/** A filled-in example file so people know exactly what shape to send back. */
export async function buildTemplateWorkbook(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "POS";
  const sheet = workbook.addWorksheet("ສິນຄ້າ");

  sheet.columns = [
    { header: "ບາໂຄດ", key: "sku", width: 20 },
    { header: "ຊື່ສິນຄ້າ", key: "name", width: 34 },
    { header: "ໝວດສິນຄ້າ", key: "category", width: 16 },
    { header: "ຫົວໜ່ວຍ", key: "unit", width: 12 },
    { header: "ລາຄາຕົ້ນທຶນ", key: "cost_price", width: 14 },
    { header: "ລາຄາຂາຍ", key: "price", width: 14 },
    { header: "ຈຸດເຕືອນ", key: "reorder_level", width: 12 },
    { header: "ຈຳນວນ", key: "stock", width: 12 },
    { header: "ລາຍລະອຽດ", key: "description", width: 30 },
  ];

  const header = sheet.getRow(1);
  header.font = { bold: true };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE0E7FF" } };
  header.height = 22;

  sheet.addRow({
    sku: "8851013101234",
    name: "ນ້ຳດື່ມ 600ml",
    category: "ເຄື່ອງດື່ມ",
    unit: "ຂວດ",
    cost_price: 2500,
    price: 4000,
    reorder_level: 24,
    stock: 120,
    description: "",
  });
  sheet.addRow({
    sku: "8850001001100",
    name: "ເປັບຊີ ກະປ໋ອງ 325ml",
    category: "ເຄື່ອງດື່ມ",
    unit: "ກະປ໋ອງ",
    cost_price: 6000,
    price: 8000,
    reorder_level: 24,
    stock: 96,
    description: "",
  });

  const notes = workbook.addWorksheet("ວິທີໃຊ້");
  notes.columns = [{ width: 90 }];
  [
    "ວິທີນຳເຂົ້າສິນຄ້າຈາກ Excel",
    "",
    "1. ຕື່ມຂໍ້ມູນໃສ່ຊີດ 'ສິນຄ້າ' — ແຖວທຳອິດຄືຫົວຕາຕະລາງ ຫ້າມລຶບ",
    "2. 'ບາໂຄດ' ແລະ 'ຊື່ສິນຄ້າ' ຈຳເປັນຕ້ອງມີ, ຖັນອື່ນຈະປະຫວ່າງໄວ້ກໍ່ໄດ້",
    "3. ຖ້າບາໂຄດມີຢູ່ໃນລະບົບແລ້ວ ຂໍ້ມູນຈະຖືກອັບເດດ (ບໍ່ສ້າງໃໝ່ຊ້ຳ)",
    "4. ຖັນ 'ຈຳນວນ' ຈະປັບສະຕັອກໃຫ້ເທົ່າກັບຕົວເລກທີ່ໃສ່ — ປະຫວ່າງໄວ້ຖ້າບໍ່ຕ້ອງການປັບ",
    "5. ບັນທຶກເປັນ .xlsx ຫຼື .csv ແລ້ວອັບໂຫຼດຄືນ",
    "",
    "ລະບົບຈະສະແດງຕົວຢ່າງໃຫ້ກວດກ່ອນສະເໝີ — ຍັງບໍ່ບັນທຶກຈົນກວ່າທ່ານຈະກົດຢືນຢັນ",
  ].forEach((line, i) => {
    const row = notes.addRow([line]);
    if (i === 0) row.font = { bold: true, size: 13 };
  });

  return Buffer.from(await workbook.xlsx.writeBuffer());
}
