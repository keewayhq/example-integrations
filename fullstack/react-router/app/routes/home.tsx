import type { Route } from "./+types/home";
import { products } from "../shop.server";
import { Storefront } from "../storefront";

export const loader = () => ({ publishableKey: process.env.KEEWAY_PUBLISHABLE_KEY!, products });

export default function Home({ loaderData }: Route.ComponentProps) {
  return <Storefront {...loaderData} />;
}
