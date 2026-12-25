"use client";

import { useEffect, useRef, useState } from "react";
import { button } from "@keeway/js";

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

export function Storefront({ products }: { products: readonly Product[] }) {
  const [message, setMessage] = useState("");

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

// On a server-rendered page React does not hand functions to <keeway-button>,
// so draw the button from an effect instead.
function PayButton({ productId, say }: { productId: string; say: (text: string) => void }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let reference = "";
    const payButton = button(host.current!, {
      // Runs on click. Send only the product id: the server knows the price.
      createSession: async () => {
        say("");
        const checkout = await api<{ sessionId: string; reference: string }>("/api/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId }),
        });
        reference = checkout.reference;
        return checkout.sessionId;
      },
      // The browser saying "paid" is not proof. Ask our own server.
      onSuccess: () =>
        api<{ status: string }>(`/api/orders/${reference}`)
          .then(({ status }) => say(`Order ${reference} is ${status === "paid" ? "paid. Thank you!" : "not paid yet."}`))
          .catch((err: Error) => say(err.message)),
      // The checkout stays open, so the customer can pay again.
      onPaymentFailed: ({ reason }) => say(`Payment failed (${reason}). The money goes back by itself.`),
      onCancel: () => say("You closed the checkout. Nothing was paid."),
      onExpired: () => say("The checkout ran out of time. Please try again."),
      onError: (err) => say(`Something went wrong: ${err.message}`),
    });
    return () => payButton.destroy();
  }, [productId, say]);

  return <div ref={host} />;
}
