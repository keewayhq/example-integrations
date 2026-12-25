import { KEEWAY_PUBLISHABLE_KEY } from "$app/env/private";
import { products } from "#lib/server/shop.ts";

export const load = () => ({ publishableKey: KEEWAY_PUBLISHABLE_KEY, products });
