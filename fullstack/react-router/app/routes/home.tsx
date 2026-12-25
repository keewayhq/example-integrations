import type { Route } from "./+types/home";
import { products } from "../shop.server";
import { Storefront } from "../storefront";

export const loader = () => ({ products });

export default function Home({ loaderData }: Route.ComponentProps) {
  return <Storefront products={loaderData.products} />;
}
