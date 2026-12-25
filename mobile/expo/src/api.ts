import { configureKeeway } from "@keeway/react-native";

// Your own server, never Keeway: the secret key must not be in an app.
// Any server from ../../servers works.
const SHOP_URL = process.env.EXPO_PUBLIC_SHOP_URL ?? "http://localhost:4242";

export interface Product {
  id: string;
  name: string;
  amount: string;
  currency: string;
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(SHOP_URL + path, options);
  const body = await res.json();
  if (!res.ok) throw new Error(body.error);
  return body;
}

export async function getProducts(): Promise<Product[]> {
  const { publishableKey, products } = await request<{ publishableKey: string; products: Product[] }>("/api/products");
  configureKeeway({ publishableKey });
  return products;
}

/** Send only the product id: the server knows the price. */
export function startCheckout(productId: string) {
  return request<{ clientSecret: string; reference: string }>("/api/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productId }),
  });
}

/** The app saying "paid" is not proof. Ask our own server. */
export async function confirmOrder(reference: string): Promise<string> {
  const order = await request<{ status: string }>(`/api/orders/${encodeURIComponent(reference)}`);
  return order.status === "paid" ? `Order ${reference} is paid. Thank you!` : `Order ${reference} is not paid yet.`;
}
