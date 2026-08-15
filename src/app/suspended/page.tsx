import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { landingFor } from "@/lib/permissions";
import { dateOnly } from "@/lib/format";
import { LogoutButton } from "@/components/LogoutButton";

export const dynamic = "force-dynamic";

/** Shown instead of the app when a shop is expired or switched off. */
export default async function SuspendedPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  // Nothing to see here once the shop is working again.
  if (!user.shop?.blocked) redirect(landingFor(user.role));

  const expired = user.shop.status === "expired";

  return (
    <div className="flex min-h-[75vh] items-center justify-center px-4">
      <div className="w-full max-w-md rounded-xl border border-amber-300 bg-white p-6 text-center shadow-sm">
        <span className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-amber-100 text-3xl">
          {expired ? "⏳" : "🔒"}
        </span>

        <h1 className="text-xl font-bold text-slate-900">
          {expired ? "ໝົດອາຍຸການໃຊ້ງານ" : "ຮ້ານຖືກປິດການໃຊ້ງານ"}
        </h1>

        <p className="mt-2 text-sm text-slate-600">
          {expired ? (
            <>
              ການໃຊ້ງານຂອງ <span className="font-semibold">{user.shop.name}</span> ໝົດອາຍຸແລ້ວ
              ເມື່ອວັນທີ <span className="font-semibold">{dateOnly(user.shop.expires_at)}</span>
              {user.shop.daysLeft < 0 && <> ({Math.abs(user.shop.daysLeft)} ມື້ຜ່ານມາ)</>}
            </>
          ) : (
            <>
              ຮ້ານ <span className="font-semibold">{user.shop.name}</span>{" "}
              ຖືກປິດການໃຊ້ງານໂດຍຜູ້ໃຫ້ບໍລິການ
            </>
          )}
        </p>

        <p className="mt-4 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600">
          ຂໍ້ມູນທັງໝົດຂອງທ່ານຍັງຢູ່ຄົບ ແລະ ຈະກັບມາໃຊ້ໄດ້ທັນທີເມື່ອຕໍ່ອາຍຸແລ້ວ
          <br />
          <span className="text-slate-500">ກະລຸນາຕິດຕໍ່ຜູ້ໃຫ້ບໍລິການເພື່ອຕໍ່ອາຍຸການໃຊ້ງານ</span>
        </p>

        <dl className="mt-4 space-y-1 text-left text-xs text-slate-500">
          <div className="flex justify-between">
            <dt>ລະຫັດຮ້ານ</dt>
            <dd className="font-mono">{user.shop.code}</dd>
          </div>
          <div className="flex justify-between">
            <dt>ບັນຊີ</dt>
            <dd className="font-mono">{user.username}</dd>
          </div>
        </dl>

        <div className="mt-5">
          <LogoutButton />
        </div>
      </div>
    </div>
  );
}
