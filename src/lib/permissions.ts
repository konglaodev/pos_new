/** Role model. Importable from client components — no server-only code here. */

export const ROLES = ["admin", "owner", "seller"] as const;
/** Shop-level roles, plus the system operator who sits above every shop. */
export const ALL_ROLES = ["superadmin", ...ROLES] as const;

export type Role = (typeof ALL_ROLES)[number];
/** Roles a shop admin can assign inside their own shop. */
export type ShopRole = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  superadmin: "ຜູ້ດູແລລະບົບໃຫຍ່",
  admin: "ຜູ້ດູແລລະບົບ",
  owner: "ເຈົ້າຂອງຮ້ານ",
  seller: "ຜູ້ຂາຍ",
};

export const ROLE_DESCRIPTION: Record<Role, string> = {
  superadmin: "ຈັດການຮ້ານທັງໝົດ, ກຳນົດອາຍຸການໃຊ້ງານ ແລະ ເປີດ-ປິດຮ້ານ",
  admin: "ໃຊ້ໄດ້ທຸກຢ່າງພາຍໃນຮ້ານ ລວມທັງຈັດການຜູ້ໃຊ້ງານ",
  owner: "ຂາຍ, ຈັດການສິນຄ້າ, ສະຕັອກ ແລະ ເບິ່ງລາຍງານ",
  seller: "ຂາຍສິນຄ້າ ແລະ ເບິ່ງຈຳນວນສະຕັອກເທົ່ານັ້ນ",
};

export type Permission =
  | "sell"
  | "products.view"
  | "products.edit"
  | "stock.view"
  | "stock.edit"
  | "reports.view"
  /** Seeing cost prices, inventory value and profit. */
  | "money.view"
  | "users.manage"
  /** Shop-level settings: display currency and payment QR codes. */
  | "settings.manage"
  /** Managing every shop in the system. */
  | "shops.manage";

const MATRIX: Record<Role, Permission[]> = {
  // A superadmin belongs to no shop, so they get no shop-level permissions at
  // all — they administer shops rather than trading inside one.
  superadmin: ["shops.manage"],
  admin: [
    "sell",
    "products.view",
    "products.edit",
    "stock.view",
    "stock.edit",
    "reports.view",
    "money.view",
    "users.manage",
    "settings.manage",
  ],
  owner: [
    "sell",
    "products.view",
    "products.edit",
    "stock.view",
    "stock.edit",
    "reports.view",
    "money.view",
    "settings.manage",
  ],
  seller: ["sell", "stock.view"],
};

export function can(role: Role, permission: Permission): boolean {
  return MATRIX[role]?.includes(permission) ?? false;
}

export type NavLink = {
  href: string;
  label: string;
  icon: string;
  permission: Permission;
};

export const NAV_LINKS: NavLink[] = [
  { href: "/shops", label: "ຈັດການຮ້ານ", icon: "🏪", permission: "shops.manage" },
  { href: "/", label: "ຂາຍສິນຄ້າ", icon: "🛒", permission: "sell" },
  { href: "/products", label: "ຂໍ້ມູນສິນຄ້າ", icon: "📦", permission: "products.view" },
  { href: "/stock", label: "ສະຕັອກ", icon: "🏷️", permission: "stock.view" },
  { href: "/reports", label: "ລາຍງານ", icon: "📊", permission: "reports.view" },
  { href: "/users", label: "ຜູ້ໃຊ້ງານ", icon: "👥", permission: "users.manage" },
  { href: "/settings", label: "ຕັ້ງຄ່າ", icon: "⚙️", permission: "settings.manage" },
];

export function navLinksFor(role: Role): NavLink[] {
  return NAV_LINKS.filter((link) => can(role, link.permission));
}

/** Where to send someone who lands on a page their role can't open. */
export function landingFor(role: Role): string {
  return navLinksFor(role)[0]?.href ?? "/";
}
