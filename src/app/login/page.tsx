import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { landingFor } from "@/lib/permissions";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const user = await getCurrentUser();
  if (user) redirect(landingFor(user.role));

  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : undefined;

  return (
    <div className="flex min-h-[80vh] items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <span className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-brand-600 text-2xl text-white">
            ₭
          </span>
          <h1 className="text-xl font-bold text-slate-900">ລະບົບຂາຍໜ້າຮ້ານ</h1>
          <p className="text-sm text-slate-500">POS System</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <LoginForm next={next} showDemoAccounts={process.env.NODE_ENV !== "production"} />
        </div>
      </div>
    </div>
  );
}
