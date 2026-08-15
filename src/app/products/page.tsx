import { listCategories, listProducts } from "@/lib/queries";
import { requireShop } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { ProductsClient } from "./ProductsClient";

export const dynamic = "force-dynamic";

export default async function ProductsPage() {
  const user = await requireShop("products.view");
  const shop = user.shop.code;

  return (
    <ProductsClient
      products={listProducts(shop)}
      categories={listCategories(shop)}
      canEdit={can(user.role, "products.edit")}
    />
  );
}
