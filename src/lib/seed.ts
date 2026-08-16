import { prisma } from "./prisma";

/** Starter catalogue for a brand-new shop, so the POS isn't empty on day one. */
export async function seedDemoProducts(shopId: number) {
  const existing = await prisma.product.count({ where: { shopId } });
  if (existing > 0) return;

  const rows: Array<[string, string, string, string, number, number, number, number]> = [
    ["8851013101234", "ນ້ຳດື່ມ ຕີງໄຫ 600ml", "ເຄື່ອງດື່ມ", "ຂວດ", 2500, 4000, 24, 120],
    ["8850001001100", "ເປັບຊີ ກະປ໋ອງ 325ml", "ເຄື່ອງດື່ມ", "ກະປ໋ອງ", 6000, 8000, 24, 96],
    ["8851959132012", "ນົມສົດ ໂຟຣໂມສ 200ml", "ເຄື່ອງດື່ມ", "ກ່ອງ", 5500, 8000, 12, 40],
    ["8850987654321", "ມາມ່າ ລົດຕົ້ມຍຳ", "ອາຫານແຫ້ງ", "ຫໍ່", 3000, 5000, 30, 150],
    ["8851234500019", "ເຂົ້າໜົມ ລາຍສ໌ ລົດດັ້ງເດີມ", "ຂະໜົມ", "ຖົງ", 8000, 12000, 20, 60],
    ["8858888000023", "ກາເຟ ດາວ 3in1 (20 ຊອງ)", "ເຄື່ອງດື່ມ", "ຫໍ່", 25000, 35000, 10, 24],
    ["8851111222333", "ນ້ຳມັນພືດ ໄກ່ຫອມ 1L", "ເຄື່ອງປຸງ", "ຂວດ", 28000, 38000, 6, 18],
    ["8852222333444", "ນ້ຳປາ ແມ່ຄົວ 700ml", "ເຄື່ອງປຸງ", "ຂວດ", 12000, 18000, 6, 8],
    ["8853333444555", "ເຂົ້າສານ ຫອມມະລິ 5kg", "ເຂົ້າສານ", "ຖົງ", 75000, 95000, 5, 12],
    ["8854444555666", "ຢາສີຟັນ ຄໍເກດ 150g", "ຂອງໃຊ້", "ຫຼອດ", 15000, 22000, 8, 5],
    ["8855555666777", "ສະບູ່ ລັກສ໌ 90g", "ຂອງໃຊ້", "ກ້ອນ", 6000, 9000, 12, 36],
    ["8856666777888", "ເຈ້ຍອະນາໄມ ຊິວເຟຣຊ (6 ມ້ວນ)", "ຂອງໃຊ້", "ຫໍ່", 22000, 30000, 6, 3],
  ];

  for (const [sku, name, category, unit, cost, price, reorder, stock] of rows) {
    await prisma.product.create({
      data: {
        shopId,
        sku,
        name,
        category,
        unit,
        costPrice: cost,
        price,
        reorderLevel: reorder,
        // Opening stock is a movement like any other, so the ledger stays the
        // single source of truth from the very first row.
        movements: {
          create: { shopId, type: "in", qty: stock, note: "ຍອດຍົກມາເລີ່ມຕົ້ນ" },
        },
      },
    });
  }
}
