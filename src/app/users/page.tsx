import { listUsers, requireShop } from "@/lib/auth";
import { UsersClient } from "./UsersClient";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const me = await requireShop("users.manage");
  return (
    <UsersClient users={await listUsers(me.shop.id)} currentUserId={me.id} shopName={me.shop.name} />
  );
}
