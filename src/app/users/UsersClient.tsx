"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Badge, Button, Card, Field, Modal, Toast, inputClass, type ToastState } from "@/components/ui";
import { del, patch, post } from "@/lib/client";
import { dateTime } from "@/lib/format";
import { ROLES, ROLE_DESCRIPTION, ROLE_LABEL, type ShopRole } from "@/lib/permissions";
import type { ShopUser } from "@/lib/auth";

const ROLE_TONE: Record<ShopRole, "blue" | "green" | "slate"> = {
  admin: "blue",
  owner: "green",
  seller: "slate",
};

type FormState = {
  username: string;
  name: string;
  role: ShopRole;
  password: string;
  active: boolean;
};

const EMPTY_FORM: FormState = {
  username: "",
  name: "",
  role: "seller",
  password: "",
  active: true,
};

export function UsersClient({
  users,
  currentUserId,
  shopName,
}: {
  users: ShopUser[];
  currentUserId: number;
  shopName: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<ShopUser | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setOpen(true);
  }

  function openEdit(u: ShopUser) {
    setEditing(u);
    setForm({
      username: u.username,
      name: u.name,
      role: u.role,
      password: "",
      active: u.active === 1,
    });
    setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await patch(`/api/users/${editing.id}`, {
          username: form.username,
          name: form.name,
          role: form.role,
          active: form.active,
          // Blank means "leave the password alone".
          ...(form.password ? { password: form.password } : {}),
        });
        setToast({ message: "ບັນທຶກການແກ້ໄຂແລ້ວ", tone: "ok" });
      } else {
        await post("/api/users", form);
        setToast({ message: "ເພີ່ມຜູ້ໃຊ້ໃໝ່ແລ້ວ", tone: "ok" });
      }
      setOpen(false);
      router.refresh();
    } catch (err) {
      setToast({ message: (err as Error).message, tone: "error" });
    } finally {
      setSaving(false);
    }
  }

  async function remove(u: ShopUser) {
    if (!confirm(`ຕ້ອງການລຶບຜູ້ໃຊ້ "${u.name}" ບໍ່?`)) return;
    try {
      await del(`/api/users/${u.id}`);
      setToast({ message: "ລຶບຜູ້ໃຊ້ແລ້ວ", tone: "ok" });
      router.refresh();
    } catch (err) {
      setToast({ message: (err as Error).message, tone: "error" });
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">ຜູ້ໃຊ້ງານ</h1>
          <p className="text-sm text-slate-500">
            {shopName} · ທັງໝົດ {users.length} ບັນຊີ
          </p>
        </div>
        <Button onClick={openCreate}>+ ເພີ່ມຜູ້ໃຊ້</Button>
      </div>

      <Card bodyClass="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">ຊື່ຜູ້ໃຊ້</th>
                <th className="px-4 py-3 font-semibold">ຊື່-ນາມສະກຸນ</th>
                <th className="px-4 py-3 font-semibold">ສິດການໃຊ້ງານ</th>
                <th className="px-4 py-3 font-semibold">ສະຖານະ</th>
                <th className="px-4 py-3 font-semibold">ແກ້ໄຂຫຼ້າສຸດ</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <span className="font-mono text-slate-800">{u.username}</span>
                    {u.id === currentUserId && (
                      <span className="ml-2 text-xs text-slate-400">(ທ່ານ)</span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">{u.name}</td>
                  <td className="px-4 py-3">
                    <Badge tone={ROLE_TONE[u.role]}>{ROLE_LABEL[u.role]}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    {u.active === 1 ? (
                      <Badge tone="green">ໃຊ້ງານໄດ້</Badge>
                    ) : (
                      <Badge tone="red">ປິດການໃຊ້ງານ</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{dateTime(u.updated_at)}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" onClick={() => openEdit(u)}>
                        ແກ້ໄຂ
                      </Button>
                      {u.id !== currentUserId && (
                        <Button variant="danger" onClick={() => remove(u)}>
                          ລຶບ
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="ຄຳອະທິບາຍສິດການໃຊ້ງານ">
        <ul className="space-y-2 text-sm">
          {ROLES.map((r) => (
            <li key={r} className="flex flex-wrap items-center gap-2">
              <Badge tone={ROLE_TONE[r]}>{ROLE_LABEL[r]}</Badge>
              <span className="text-slate-600">{ROLE_DESCRIPTION[r]}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Modal
        open={open}
        title={editing ? `ແກ້ໄຂຜູ້ໃຊ້: ${editing.name}` : "ເພີ່ມຜູ້ໃຊ້ໃໝ່"}
        onClose={() => setOpen(false)}
      >
        <form onSubmit={save} className="space-y-4">
          <Field label="ຊື່ຜູ້ໃຊ້ (ສຳລັບເຂົ້າສູ່ລະບົບ) *">
            <input
              required
              value={form.username}
              onChange={(e) => set("username", e.target.value)}
              className={inputClass}
              autoComplete="off"
              placeholder="seller2"
            />
          </Field>

          <Field label="ຊື່-ນາມສະກຸນ *" hint="ຊື່ນີ້ຈະປາກົດຢູ່ໃບບິນ ແລະ ລາຍງານ">
            <input
              required
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              className={inputClass}
              placeholder="ນາງ ສົມໃຈ"
            />
          </Field>

          <Field label="ສິດການໃຊ້ງານ *" hint={ROLE_DESCRIPTION[form.role]}>
            <div className="grid gap-2 sm:grid-cols-3">
              {ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => set("role", r)}
                  className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
                    form.role === r
                      ? "border-brand-500 bg-brand-50 text-brand-700"
                      : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {ROLE_LABEL[r]}
                </button>
              ))}
            </div>
          </Field>

          <Field
            label={editing ? "ຕັ້ງລະຫັດຜ່ານໃໝ່" : "ລະຫັດຜ່ານ *"}
            hint={
              editing
                ? "ປະຫວ່າງໄວ້ຖ້າບໍ່ຕ້ອງການປ່ຽນ · ການປ່ຽນຈະບັງຄັບໃຫ້ອອກຈາກລະບົບທຸກເຄື່ອງ"
                : "ຢ່າງໜ້ອຍ 6 ຕົວອັກສອນ"
            }
          >
            <input
              required={!editing}
              type="password"
              value={form.password}
              onChange={(e) => set("password", e.target.value)}
              className={inputClass}
              autoComplete="new-password"
              placeholder="••••••"
            />
          </Field>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => set("active", e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            ເປີດໃຫ້ບັນຊີນີ້ເຂົ້າສູ່ລະບົບໄດ້
          </label>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              ຍົກເລີກ
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "ກຳລັງບັນທຶກ..." : "ບັນທຶກ"}
            </Button>
          </div>
        </form>
      </Modal>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
