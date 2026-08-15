"use client";

import { useRouter } from "next/navigation";
import { Button } from "./ui";
import { post } from "@/lib/client";

export function LogoutButton({ label = "ອອກຈາກລະບົບ" }: { label?: string }) {
  const router = useRouter();

  return (
    <Button
      variant="secondary"
      onClick={async () => {
        await post("/api/auth/logout", {}).catch(() => null);
        router.replace("/login");
        router.refresh();
      }}
    >
      🚪 {label}
    </Button>
  );
}
