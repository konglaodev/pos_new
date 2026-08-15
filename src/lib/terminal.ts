import { listCategories, listProducts } from "./queries";
import type { AuthUser } from "./auth";
import type { ShopWithStatus } from "./shops";

/**
 * Shapes returned to the tablet terminal. Deliberately narrower than the web
 * API: cost price and inventory value never cross this boundary, so a seller's
 * device simply never receives the shop's margins.
 */
export type TerminalProduct = {
  id: number;
  sku: string;
  name: string;
  category: string | null;
  unit: string;
  price: number;
  stock: number;
  image: string | null;
};

export type TerminalShop = {
  code: string;
  name: string;
  address: string | null;
  phone: string | null;
  tax_id: string | null;
  expires_at: string;
  daysLeft: number;
};

export type TerminalSession = {
  user: { id: number; username: string; name: string; role: string };
  shop: TerminalShop;
};

export function terminalShop(shop: ShopWithStatus): TerminalShop {
  return {
    code: shop.code,
    name: shop.name,
    address: shop.address,
    phone: shop.phone,
    tax_id: shop.tax_id,
    expires_at: shop.expires_at,
    daysLeft: shop.daysLeft,
  };
}

export function terminalSession(user: AuthUser & { shop: ShopWithStatus }): TerminalSession {
  return {
    user: { id: user.id, username: user.username, name: user.name, role: user.role },
    shop: terminalShop(user.shop),
  };
}

export function terminalCatalog(shopCode: string) {
  const products: TerminalProduct[] = listProducts(shopCode, { onlyActive: true }).map((p) => ({
    id: p.id,
    sku: p.sku,
    name: p.name,
    category: p.category,
    unit: p.unit,
    price: p.price,
    stock: p.stock,
    image: p.image,
  }));

  return { products, categories: listCategories(shopCode) };
}
