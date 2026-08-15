export type MovementType = "in" | "out" | "adjust" | "sale" | "return";

export type Product = {
  id: number;
  sku: string;
  name: string;
  category: string | null;
  unit: string;
  cost_price: number;
  price: number;
  reorder_level: number;
  description: string | null;
  /** Filename served from /api/uploads/[file], or null. */
  image: string | null;
  active: number;
  created_at: string;
  updated_at: string;
  /** Derived from the stock_movements ledger. */
  stock: number;
};

export type StockMovement = {
  id: number;
  product_id: number;
  type: MovementType;
  qty: number;
  note: string | null;
  sale_id: number | null;
  created_at: string;
  sku: string;
  name: string;
  unit: string;
};

export type SaleItem = {
  id: number;
  sale_id: number;
  product_id: number | null;
  sku: string;
  name: string;
  price: number;
  cost_price: number;
  qty: number;
  line_total: number;
};

export type Sale = {
  id: number;
  code: string;
  subtotal: number;
  discount: number;
  total: number;
  paid: number;
  change_due: number;
  payment_method: string;
  user_id: number | null;
  /** Name of whoever rang the sale, snapshotted at the time. */
  cashier: string | null;
  created_at: string;
  item_count?: number;
};

export type SaleWithItems = Sale & { items: SaleItem[] };

export type CartLine = {
  product_id: number;
  sku: string;
  name: string;
  image: string | null;
  unit: string;
  price: number;
  cost_price: number;
  qty: number;
  stock: number;
};

export type DailyReportRow = {
  day: string;
  sales_count: number;
  items_sold: number;
  revenue: number;
  cost: number;
  profit: number;
};
