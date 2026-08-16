import { listCategories, listProducts } from "@/lib/queries";
import { requireShop } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { ProductsClient } from "./ProductsClient";

export const dynamic = "force-dynamic";

export default async function ProductsPage() {
  const user = await requireShop("products.view");
  const shopId = user.shop.id;

  return (
    <ProductsClient
      products={await listProducts(shopId)}
      categories={await listCategories(shopId)}
      canEdit={can(user.role, "products.edit")}
    />
  );
}
