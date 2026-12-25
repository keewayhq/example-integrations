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
      createSession={async () => {
        say("");
        const checkout = await startCheckout(product.id);
        reference.current = checkout.reference;
        return checkout.sessionId;
      }}
      onkeeway-success={() => confirmOrder(reference.current).then(say, (err: Error) => say(err.message))}
      // The checkout stays open, so the customer can pay again.
      onkeeway-payment-failed={(e) => say(`Payment failed (${e.detail.reason}). The money goes back by itself.`)}
      onkeeway-cancel={() => say("You closed the checkout. Nothing was paid.")}
      onkeeway-expired={() => say("The checkout ran out of time. Please try again.")}
      onkeeway-error={(e) => say(`Something went wrong: ${e.detail.message}`)}
    />
  );
}
