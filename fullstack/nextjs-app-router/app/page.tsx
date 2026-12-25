import { products } from "@/lib/shop";
import { Storefront } from "./storefront";

export default function Page() {
  return <Storefront products={products} />;
}
