import { listCategories, listProducts } from "./queries";
import { listPaymentQr } from "./paymentQr";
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
  /** Display currency code; the till formats money with it. */
  currency: string;
  expires_at: string;
  daysLeft: number;
};

/** Bank/wallet QR a customer can scan. No cost data, safe for a till. */
export type TerminalQr = {
  id: number;
  label: string;
  image: string;
  note: string | null;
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
    currency: shop.currency,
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

export async function terminalCatalog(shopId: number) {
  const products: TerminalProduct[] = (await listProducts(shopId, { onlyActive: true })).map((p) => ({
    id: p.id,
    sku: p.sku,
    name: p.name,
    category: p.category,
    unit: p.unit,
    price: p.price,
    stock: p.stock,
    image: p.image,
  }));

  const qrCodes: TerminalQr[] = (await listPaymentQr(shopId, true)).map((q) => ({
    id: q.id,
    label: q.label,
    image: q.image,
    note: q.note,
  }));

  return { products, categories: await listCategories(shopId), qrCodes };
}
