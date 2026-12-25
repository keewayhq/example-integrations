import { connection } from "next/server";
import { products } from "@/lib/shop";
import { Storefront } from "./storefront";

export default async function Page() {
  await connection(); // read the key when the server runs, not at build time
  return <Storefront publishableKey={process.env.KEEWAY_PUBLISHABLE_KEY!} products={products} />;
}
