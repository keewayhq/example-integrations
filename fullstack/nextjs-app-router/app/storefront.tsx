"use client";

import { useEffect, useRef, useState } from "react";
import { configure, KeewayButton } from "@keeway/js/react";

interface Product {
  id: string;
  name: string;
  amount: string;
  currency: string;
}

async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(path, options);
  const body = await res.json();
  if (!res.ok) throw new Error(body.error);
  return body;
}

export function Storefront({ publishableKey, products }: { publishableKey: string; products: readonly Product[] }) {
  const [message, setMessage] = useState("");

  useEffect(() => {
    configure({ publishableKey });
  }, [publishableKey]);

  return (
    <main>
      <h1>Sample shop</h1>
      <p className="muted">Test mode. No real money moves.</p>
      <ul className="products">
        {products.map((product) => (
          <li key={product.id} className="product">
            <h2>{product.name}</h2>
            <p>
              {product.currency} {product.amount}
            </p>
            <PayButton productId={product.id} say={setMessage} />
          </li>
        ))}
      </ul>
      <p className="message" role="status">
        {message}
      </p>
    </main>
  );
}

function PayButton({ productId, say }: { productId: string; say: (text: string) => void }) {
  const reference = useRef("");

  return (
    <KeewayButton
      // Runs on click. Send only the product id: the server knows the price.
      fetchClientSecret={async () => {
        say("");
        const checkout = await api<{ clientSecret: string; reference: string }>("/api/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId }),
        });
        reference.current = checkout.reference;
        return checkout.clientSecret;
      }}
      // The browser saying "paid" is not proof. Ask our own server.
      onSent={({ amount }) => {
        // Less or more cancels the order, so only "exact" is worth a check.
        if (amount !== "exact") return say(`You sent ${amount} than the order. All of the money goes back by itself.`);
        api<{ status: string }>(`/api/orders/${reference.current}`)
          .then(({ status }) => say(`Order ${reference.current} is ${status === "paid" ? "paid. Thank you!" : "not paid yet."}`))
          .catch((err: Error) => say(err.message));
      }}
      onFailed={({ reason }) => say(reason === "cancelled" ? "You cancelled. Nothing was paid." : "Time ran out. Please try again.")}
      onError={(err) => say(`Something went wrong: ${err.message}`)}
    />
  );
}
