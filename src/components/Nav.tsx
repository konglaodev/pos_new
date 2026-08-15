"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Button, Field, Modal, Toast, inputClass, type ToastState } from "./ui";
import { post } from "@/lib/client";
import { ROLE_LABEL, navLinksFor, type Role } from "@/lib/permissions";
import { dateOnly } from "@/lib/format";

type NavShop = { name: string; code: string; expires_at: string; daysLeft: number; status: string };
type NavUser = {
  id: number;
  username: string;
  name: string;
  role: Role;
  shop: NavShop | null;
};

export function Nav({ user }: { user: NavUser }) {
  const pathname = usePathname();
  const router = useRouter();
  const links = navLinksFor(user.role);

  const [menuOpen, setMenuOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);

  async function logout() {
    await post("/api/auth/logout", {}).catch(() => null);
    router.replace("/login");
    router.refresh();
  }

  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-[1400px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link href={links[0]?.href ?? "/"} className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-600 text-lg text-white">
            ₭
          </span>
          <span className="leading-tight">
            <span className="block text-lg font-bold text-slate-900">
              {user.shop ? user.shop.name : "ລະບົບຂາຍໜ້າຮ້ານ"}
            </span>
            {user.shop && (
              <span className="block font-mono text-[11px] text-slate-400">{user.shop.code}</span>
            )}
          </span>
        </Link>

        <nav className="flex flex-1 flex-wrap items-center gap-1">
          {links.map((link) => {
            const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? "bg-brand-50 text-brand-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <span className="mr-1.5" aria-hidden>
                  {link.icon}
                </span>
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="relative">
          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="flex items-center gap-2 rounded-lg border border-slate-200 py-1.5 pl-2 pr-3 text-left hover:bg-slate-50"
          >
            <span className="grid h-7 w-7 place-items-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">
              {user.name.trim().charAt(0)}
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-medium text-slate-800">{user.name}</span>
              <span className="block text-[11px] text-slate-500">{ROLE_LABEL[user.role]}</span>
            </span>
            <span className="text-xs text-slate-400" aria-hidden>
              ▾
            </span>
          </button>

          {menuOpen && (
            <>
              <button
                className="fixed inset-0 z-10 cursor-default"
                aria-label="ປິດເມນູ"
                onClick={() => setMenuOpen(false)}
              />
              <div className="absolute right-0 z-20 mt-1 w-52 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
                <div className="border-b border-slate-100 px-3 py-2 text-xs text-slate-500">
                  ເຂົ້າສູ່ລະບົບເປັນ <span className="font-mono">{user.username}</span>
                </div>
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    setPwOpen(true);
                  }}
                  className="block w-full px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                >
                  🔑 ປ່ຽນລະຫັດຜ່ານ
                </button>
                <button
                  onClick={logout}
                  className="block w-full px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                >
                  🚪 ອອກຈາກລະບົບ
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {user.shop?.status === "expiring" && (
        <div className="border-t border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-xs text-amber-800">
          ⚠️ ການໃຊ້ງານຈະໝົດອາຍຸໃນອີກ {user.shop.daysLeft} ມື້ (ວັນທີ{" "}
          {dateOnly(user.shop.expires_at)}) — ກະລຸນາຕິດຕໍ່ຜູ້ໃຫ້ບໍລິການເພື່ອຕໍ່ອາຍຸ
        </div>
      )}

      <ChangePasswordModal
        open={pwOpen}
        onClose={() => setPwOpen(false)}
        onDone={(message, tone) => setToast({ message, tone })}
      />
      <Toast toast={toast} onClose={() => setToast(null)} />
    </header>
  );
}

function ChangePasswordModal({
  open,
  onClose,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  onDone: (message: string, tone: "ok" | "error") => void;
}) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (next !== confirm) return onDone("ລະຫັດຜ່ານໃໝ່ບໍ່ກົງກັນ", "error");

    setBusy(true);
    try {
      await post("/api/auth/password", { current, next });
      onDone("ປ່ຽນລະຫັດຜ່ານແລ້ວ", "ok");
      setCurrent("");
      setNext("");
      setConfirm("");
      onClose();
    } catch (err) {
      onDone((err as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} title="ປ່ຽນລະຫັດຜ່ານ" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="ລະຫັດຜ່ານປັດຈຸບັນ">
          <input
            required
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="ລະຫັດຜ່ານໃໝ່" hint="ຢ່າງໜ້ອຍ 6 ຕົວອັກສອນ">
          <input
            required
            type="password"
            autoComplete="new-password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="ຢືນຢັນລະຫັດຜ່ານໃໝ່">
          <input
            required
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className={inputClass}
          />
        </Field>
        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
          <Button type="button" variant="secondary" onClick={onClose}>
            ຍົກເລີກ
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "ກຳລັງບັນທຶກ..." : "ບັນທຶກ"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
