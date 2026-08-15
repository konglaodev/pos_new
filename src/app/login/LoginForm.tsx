"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, inputClass } from "@/components/ui";
import { post } from "@/lib/client";
import { ROLE_LABEL } from "@/lib/permissions";

const DEMO = [
  { username: "superadmin", password: "super123", role: "superadmin" as const },
  { username: "admin", password: "admin123", role: "admin" as const },
  { username: "owner", password: "owner123", role: "owner" as const },
  { username: "seller", password: "seller123", role: "seller" as const },
];

/** Only ever follow same-site paths — never an absolute URL from the query. */
function safeNext(next: string | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return "/";
  return next;
}

export function LoginForm({
  next,
  showDemoAccounts,
}: {
  next?: string;
  showDemoAccounts: boolean;
}) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await post("/api/auth/login", { username, password });
      router.replace(safeNext(next));
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <h2 className="text-center font-semibold text-slate-900">ເຂົ້າສູ່ລະບົບ</h2>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      <Field label="ຊື່ຜູ້ໃຊ້">
        <input
          autoFocus
          required
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          className={inputClass}
          placeholder="admin"
        />
      </Field>

      <Field label="ລະຫັດຜ່ານ">
        <input
          required
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          className={inputClass}
          placeholder="••••••"
        />
      </Field>

      <Button type="submit" disabled={busy} className="w-full py-2.5">
        {busy ? "ກຳລັງເຂົ້າສູ່ລະບົບ..." : "ເຂົ້າສູ່ລະບົບ"}
      </Button>

      {showDemoAccounts && (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3">
          <p className="mb-2 text-xs font-medium text-slate-600">
            ບັນຊີເລີ່ມຕົ້ນ (ກົດເພື່ອກອກ) — ກະລຸນາປ່ຽນລະຫັດຜ່ານກ່ອນໃຊ້ງານຈິງ
          </p>
          <div className="flex flex-col gap-1">
            {DEMO.map((d) => (
              <button
                key={d.username}
                type="button"
                onClick={() => {
                  setUsername(d.username);
                  setPassword(d.password);
                }}
                className="flex items-center justify-between rounded-md bg-white px-2 py-1.5 text-left text-xs text-slate-600 hover:bg-brand-50"
              >
                <span className="font-mono">
                  {d.username} / {d.password}
                </span>
                <span className="text-slate-400">{ROLE_LABEL[d.role]}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </form>
  );
}
