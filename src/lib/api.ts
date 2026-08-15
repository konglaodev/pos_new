import { NextResponse } from "next/server";
import { PosError } from "./queries";
import { AuthError } from "./auth";
import { ShopError } from "./shops";

/** Turn an error (or plain message) into a Lao-facing JSON error response. */
export function fail(err: unknown, status = 400) {
  let message = "ເກີດຂໍ້ຜິດພາດ ກະລຸນາລອງໃໝ່";

  if (typeof err === "string") {
    message = err;
  } else if (err instanceof AuthError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  } else if (err instanceof PosError || err instanceof ShopError) {
    message = err.message;
  } else if (err instanceof Error) {
    if (err.message.includes("UNIQUE constraint failed: products.sku")) {
      message = "ລະຫັດ/ບາໂຄດນີ້ຖືກໃຊ້ແລ້ວ";
    } else if (err.message.includes("UNIQUE constraint failed: users.username")) {
      message = "ຊື່ຜູ້ໃຊ້ນີ້ຖືກໃຊ້ແລ້ວ";
    } else if (err.message.includes("UNIQUE constraint failed: shops.code")) {
      message = "ລະຫັດຮ້ານນີ້ຖືກໃຊ້ແລ້ວ";
    } else if (err.message.startsWith("Invalid shop code")) {
      message = "ລະຫັດຮ້ານບໍ່ຖືກຕ້ອງ";
    } else {
      console.error(err);
    }
  }

  return NextResponse.json({ error: message }, { status });
}
