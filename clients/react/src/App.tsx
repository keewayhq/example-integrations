import { useEffect, useRef, useState } from "react";
import "@keeway/js/element"; // registers <keeway-button>
import { confirmOrder, getProducts, startCheckout, type Product } from "./api";

export function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    getProducts().then(setProducts, (err: Error) => setMessage(err.message));
  }, []);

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
            <PayButton product={product} say={setMessage} />
          </li>
        ))}
      </ul>
      <p className="message" role="status">
        {message}
      </p>
    </main>
  );
}

function PayButton({ product, say }: { product: Product; say: (text: string) => void }) {
  const reference = useRef("");

  return (
    <keeway-button
      fetchClientSecret={async () => {
        say("");
        const checkout = await startCheckout(product.id);
        reference.current = checkout.reference;
        return checkout.clientSecret;
      }}
      onkeeway-sent={(e) => {
        // Less or more cancels the order, so only "exact" is worth a check.
        if (e.detail.amount !== "exact") return say(`You sent ${e.detail.amount} than the order. All of the money goes back by itself.`);
        confirmOrder(reference.current).then(say, (err: Error) => say(err.message));
      }}
      onkeeway-failed={(e) => say(e.detail.reason === "cancelled" ? "You cancelled. Nothing was paid." : "Time ran out. Please try again.")}
      onkeeway-error={(e) => say(`Something went wrong: ${e.detail.message}`)}
    />
  );
}
